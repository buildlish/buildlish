import { db } from '../database/connection'
import { TenantContext } from '../database/tenant'
import { cache } from '../cache'
import { DomainEngine } from '../domain/DomainEngine'
import type { Domain, DomainContext } from '../domain/types'

export interface RecordRuleDefinition {
  id: string
  name: string
  model: string
  group_id: string
  domain: Domain
  perm_read: boolean
  perm_create: boolean
  perm_update: boolean
  perm_delete: boolean
  global: boolean
}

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
 *
 * Now delegates domain → SQL compilation to the unified DomainEngine.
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

    const context: DomainContext = {
      userId: tenant.userId,
      companyId: tenant.companyId,
      departmentId: tenant.departmentId,
      branchId: tenant.branchId,
      tenantId: tenant.tenantId,
      now: new Date(),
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
        const result = DomainEngine.toSQL(rule.domain, tableName, context, offset)
        if (result.where && result.where !== '1=1') {
          groupClauses.push(`(${result.where})`)
          allParams.push(...result.params)
          offset = result.paramOffset
        }
      }
      if (groupClauses.length > 0) {
        allClauses.push(`(${groupClauses.join(' OR ')})`)
      }
    }

    // Global rules: each AND'd
    for (const rule of globalRules) {
      const result = DomainEngine.toSQL(rule.domain, tableName, context, offset)
      if (result.where && result.where !== '1=1') {
        allClauses.push(`(${result.where})`)
        allParams.push(...result.params)
        offset = result.paramOffset
      }
    }

    return { whereClauses: allClauses, params: allParams, paramOffset: offset }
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
