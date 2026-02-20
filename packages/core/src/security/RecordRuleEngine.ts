import { db } from '../database/connection'
import { TenantContext } from '../database/tenant'
import { cache } from '../cache'
import { logger } from '../logger'

export interface RecordRuleDefinition {
  id: string
  name: string
  model: string
  group_id: string
  domain: DomainTuple[]
  perm_read: boolean
  perm_create: boolean
  perm_update: boolean
  perm_delete: boolean
  global: boolean
}

/**
 * Domain tuple: ['field', 'operator', 'value']
 * Operators: '=', '!=', '>', '<', '>=', '<=', 'in', 'not in', 'like', 'ilike'
 * Special values: '$user_id', '$company_id', '$department_id', '$branch_id', '$tenant_id'
 */
type DomainTuple = [string, string, any]

type CrudAction = 'read' | 'create' | 'update' | 'delete' | 'list'

const ACTION_PERM_MAP: Record<string, string> = {
  read: 'perm_read',
  list: 'perm_read',
  create: 'perm_create',
  update: 'perm_update',
  delete: 'perm_delete',
}

const CACHE_TTL = 120 // 2 minutes
const SUPERUSER_PERMISSIONS = ['*:*', 'system:admin']

/**
 * Record Rule Engine — Row-Level Security.
 *
 * Evaluates rules stored in `record_rules` table and injects additional
 * WHERE clauses into BaseModel queries to restrict which records a user can access.
 *
 * Rules are scoped by group membership:
 * - Group-specific rules are OR'd (user sees records matching ANY of their group rules)
 * - Global rules are AND'd (restrictive — every global rule must be satisfied)
 */
export class RecordRuleEngine {
  /**
   * Evaluate applicable record rules and return SQL fragments to inject into WHERE.
   */
  static async evaluate(
    tableName: string,
    action: CrudAction,
    paramOffset: number = 0
  ): Promise<{ whereClauses: string[]; params: any[]; paramOffset: number }> {
    const tenant = TenantContext.getCurrentTenant()
    if (!tenant?.userId) {
      return { whereClauses: [], params: [], paramOffset }
    }

    // Superusers bypass record rules
    if (tenant.permissions && SUPERUSER_PERMISSIONS.some(p => tenant.permissions!.includes(p))) {
      return { whereClauses: [], params: [], paramOffset }
    }

    const groupIds = await this.getUserGroupIds(tenant.userId)
    if (groupIds.length === 0) {
      return { whereClauses: [], params: [], paramOffset }
    }

    const rules = await this.getRulesForModel(tableName, groupIds, action)
    if (rules.length === 0) {
      return { whereClauses: [], params: [], paramOffset }
    }

    const globalRules = rules.filter(r => r.global)
    const groupRules = rules.filter(r => !r.global)

    const allClauses: string[] = []
    const allParams: any[] = []
    let offset = paramOffset

    // Group rules: OR'd together
    if (groupRules.length > 0) {
      const groupClauses: string[] = []
      for (const rule of groupRules) {
        const result = this.buildDomainSQL(rule.domain, offset, tenant)
        if (result.clause) {
          groupClauses.push(`(${result.clause})`)
          allParams.push(...result.params)
          offset = result.nextOffset
        }
      }
      if (groupClauses.length > 0) {
        allClauses.push(`(${groupClauses.join(' OR ')})`)
      }
    }

    // Global rules: each AND'd
    for (const rule of globalRules) {
      const result = this.buildDomainSQL(rule.domain, offset, tenant)
      if (result.clause) {
        allClauses.push(`(${result.clause})`)
        allParams.push(...result.params)
        offset = result.nextOffset
      }
    }

    return { whereClauses: allClauses, params: allParams, paramOffset: offset }
  }

  private static buildDomainSQL(
    domain: DomainTuple[],
    startOffset: number,
    tenant: any
  ): { clause: string; params: any[]; nextOffset: number } {
    const parts: string[] = []
    const params: any[] = []
    let offset = startOffset

    for (const [field, op, rawValue] of domain) {
      const value = this.resolveValue(rawValue, tenant)

      switch (op) {
        case '=':
          if (value === null) {
            parts.push(`${field} IS NULL`)
          } else {
            offset++
            parts.push(`${field} = $${offset}`)
            params.push(value)
          }
          break
        case '!=':
          if (value === null) {
            parts.push(`${field} IS NOT NULL`)
          } else {
            offset++
            parts.push(`${field} != $${offset}`)
            params.push(value)
          }
          break
        case '>':
        case '<':
        case '>=':
        case '<=':
          offset++
          parts.push(`${field} ${op} $${offset}`)
          params.push(value)
          break
        case 'in':
          if (Array.isArray(value) && value.length > 0) {
            const placeholders = value.map(() => {
              offset++
              return `$${offset}`
            })
            parts.push(`${field} IN (${placeholders.join(', ')})`)
            params.push(...value)
          }
          break
        case 'not in':
          if (Array.isArray(value) && value.length > 0) {
            const placeholders = value.map(() => {
              offset++
              return `$${offset}`
            })
            parts.push(`${field} NOT IN (${placeholders.join(', ')})`)
            params.push(...value)
          }
          break
        case 'like':
          offset++
          parts.push(`${field} LIKE $${offset}`)
          params.push(value)
          break
        case 'ilike':
          offset++
          parts.push(`${field} ILIKE $${offset}`)
          params.push(value)
          break
        default:
          logger.warn(`Unknown record rule operator: ${op}`)
      }
    }

    return {
      clause: parts.join(' AND '),
      params,
      nextOffset: offset,
    }
  }

  private static resolveValue(value: any, tenant: any): any {
    if (typeof value !== 'string') return value

    switch (value) {
      case '$user_id': return tenant.userId
      case '$company_id': return tenant.companyId
      case '$department_id': return tenant.departmentId
      case '$branch_id': return tenant.branchId
      case '$tenant_id': return tenant.tenantId
      default: return value
    }
  }

  private static async getUserGroupIds(userId: string): Promise<string[]> {
    const cacheKey = `rr:user_groups:${userId}`
    try {
      const cached = await cache.get<string[]>(cacheKey)
      if (cached) return cached
    } catch { /* cache miss */ }

    try {
      const sql = `
        SELECT g.id FROM groups g
        JOIN user_groups ug ON ug.group_id = g.id
        WHERE ug.user_id = $1 AND g.is_active = true
      `
      const results = await db.getMany<{ id: string }>(sql, [userId])
      const ids = results.map(r => r.id)
      try { await cache.set(cacheKey, ids, CACHE_TTL) } catch { /* ignore */ }
      return ids
    } catch {
      return []
    }
  }

  private static async getRulesForModel(
    tableName: string,
    groupIds: string[],
    action: CrudAction
  ): Promise<RecordRuleDefinition[]> {
    const permField = ACTION_PERM_MAP[action] || 'perm_read'
    const cacheKey = `rr:rules:${tableName}:${groupIds.sort().join(',')}`

    try {
      const cached = await cache.get<RecordRuleDefinition[]>(cacheKey)
      if (cached) return cached.filter((r: any) => r[permField])
    } catch { /* cache miss */ }

    try {
      const placeholders = groupIds.map((_, i) => `$${i + 2}`).join(', ')
      const sql = `
        SELECT id, name, model, group_id, domain,
               perm_read, perm_create, perm_update, perm_delete, global
        FROM record_rules
        WHERE model = $1 AND group_id IN (${placeholders}) AND is_active = true
        ORDER BY sequence ASC
      `
      const results = await db.getMany<RecordRuleDefinition>(sql, [tableName, ...groupIds])
      try { await cache.set(cacheKey, results, CACHE_TTL) } catch { /* ignore */ }
      return results.filter((r: any) => r[permField])
    } catch {
      return []
    }
  }
}
