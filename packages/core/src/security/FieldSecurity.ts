import { db } from '../database/connection'
import { TenantContext } from '../database/tenant'
import { cache } from '../cache'

const CACHE_TTL = 120
const SUPERUSER_PERMISSIONS = ['*:*', 'system:admin']

/**
 * Field-Level Security.
 *
 * Filters fields based on `readGroups` and `writeGroups` defined in FieldDefinition.
 * If a field has readGroups/writeGroups set, only users belonging to those groups
 * can see/modify the field. If not set, all authenticated users can access the field.
 */
export class FieldSecurity {
  /**
   * Remove fields the current user is not authorized to read.
   */
  static async filterReadFields<T extends Record<string, any>>(
    record: T,
    schema: Record<string, any>
  ): Promise<T> {
    const tenant = TenantContext.getCurrentTenant()
    if (!tenant?.userId) return record
    if (tenant.permissions && this.isSuperUser(tenant.permissions)) return record

    const userGroupCodes = await this.getUserGroupCodes(tenant.userId)
    const result = { ...record }

    for (const [field, def] of Object.entries(schema)) {
      if (def.readGroups && def.readGroups.length > 0) {
        const hasAccess = def.readGroups.some((g: string) => userGroupCodes.includes(g))
        if (!hasAccess) {
          delete result[field]
          delete result[`${field}__translations`]
        }
      }
    }

    return result
  }

  /**
   * Remove fields the current user is not authorized to write.
   */
  static async filterWriteFields<T extends Record<string, any>>(
    data: T,
    schema: Record<string, any>
  ): Promise<T> {
    const tenant = TenantContext.getCurrentTenant()
    if (!tenant?.userId) return data
    if (tenant.permissions && this.isSuperUser(tenant.permissions)) return data

    const userGroupCodes = await this.getUserGroupCodes(tenant.userId)
    const result = { ...data }

    for (const [field, def] of Object.entries(schema)) {
      if (def.writeGroups && def.writeGroups.length > 0) {
        if (field in result) {
          const hasAccess = def.writeGroups.some((g: string) => userGroupCodes.includes(g))
          if (!hasAccess) {
            delete result[field]
          }
        }
      }
    }

    return result
  }

  private static async getUserGroupCodes(userId: string): Promise<string[]> {
    const cacheKey = `fs:group_codes:${userId}`
    try {
      const cached = await cache.get<string[]>(cacheKey)
      if (cached) return cached
    } catch { /* cache miss */ }

    try {
      const sql = `
        SELECT g.code FROM groups g
        JOIN user_groups ug ON ug.group_id = g.id
        WHERE ug.user_id = $1 AND g.is_active = true
      `
      const results = await db.getMany<{ code: string }>(sql, [userId])
      const codes = results.map(r => r.code)
      try { await cache.set(cacheKey, codes, CACHE_TTL) } catch { /* ignore */ }
      return codes
    } catch {
      return []
    }
  }

  private static isSuperUser(permissions: string[]): boolean {
    return SUPERUSER_PERMISSIONS.some(p => permissions.includes(p))
  }
}
