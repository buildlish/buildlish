import { db, logger } from '@buildlish/core'
import { cache } from '@buildlish/core'

/**
 * Dynamic Permission Resolution Service
 * Resolves permissions via: user_groups → groups → group_roles → roles → role_permissions → permissions
 */
export class PermissionService {
  private static readonly CACHE_TTL = 300 // 5 minutes
  private static readonly CACHE_PREFIX = 'user_perms:'

  /**
   * Resolve all effective permission codes for a user.
   * Returns array of permission code strings like ["companies:create", "users:read", ...]
   */
  static async resolveUserPermissions(userId: string): Promise<string[]> {
    const cacheKey = `${this.CACHE_PREFIX}${userId}`
    try {
      const cached = await cache.get<string[]>(cacheKey)
      if (cached) return cached
    } catch {
      // Cache unavailable, proceed without it
    }

    try {
      // Check user type first — admin/system users always get superuser access
      const userSql = `SELECT permissions, type FROM users WHERE id = $1`
      const userResult = await db.getOne<{ permissions: string[] | null; type: string | null }>(userSql, [userId])

      if (userResult?.type === 'admin' || userResult?.type === 'system') {
        const adminPerms = ['*:*']
        try { await cache.set(cacheKey, adminPerms, this.CACHE_TTL) } catch {}
        return adminPerms
      }

      // Resolve granular permissions from group → role → permission chain
      const sql = `
        SELECT DISTINCT p.code
        FROM permissions p
        JOIN role_permissions rp ON rp.permission_id = p.id
        JOIN roles r ON r.id = rp.role_id AND r.is_active = true
        JOIN group_roles gr ON gr.role_id = r.id
        JOIN groups g ON g.id = gr.group_id AND g.is_active = true
        JOIN user_groups ug ON ug.group_id = g.id
        WHERE ug.user_id = $1
          AND p.is_active = true
      `

      const results = await db.getMany<{ code: string }>(sql, [userId])
      const permissions = results.map(r => r.code)

      // If no group/role permissions, fall back to legacy JSONB field on user
      if (permissions.length === 0) {
        if (userResult?.permissions && Array.isArray(userResult.permissions) && userResult.permissions.length > 0) {
          return userResult.permissions
        }
      }

      try {
        await cache.set(cacheKey, permissions, this.CACHE_TTL)
      } catch {
        // Cache unavailable
      }

      return permissions
    } catch (error) {
      logger.error('Failed to resolve user permissions', error)
      return []
    }
  }

  /**
   * Resolve all role codes for a user.
   */
  static async resolveUserRoles(userId: string): Promise<string[]> {
    try {
      const sql = `
        SELECT DISTINCT r.code
        FROM roles r
        JOIN group_roles gr ON gr.role_id = r.id
        JOIN groups g ON g.id = gr.group_id AND g.is_active = true
        JOIN user_groups ug ON ug.group_id = g.id
        WHERE ug.user_id = $1
          AND r.is_active = true
      `
      const results = await db.getMany<{ code: string }>(sql, [userId])
      const roles = results.map(r => r.code)

      // Fallback to legacy JSONB field
      if (roles.length === 0) {
        const userSql = `SELECT roles FROM users WHERE id = $1`
        const userResult = await db.getOne<{ roles: string[] | null }>(userSql, [userId])
        if (userResult?.roles && Array.isArray(userResult.roles) && userResult.roles.length > 0) {
          return userResult.roles
        }
      }

      return roles
    } catch (error) {
      logger.error('Failed to resolve user roles', error)
      return []
    }
  }

  /**
   * Resolve all group names for a user.
   */
  static async resolveUserGroups(userId: string): Promise<string[]> {
    try {
      const sql = `
        SELECT g.name
        FROM groups g
        JOIN user_groups ug ON ug.group_id = g.id
        WHERE ug.user_id = $1
          AND g.is_active = true
      `
      const results = await db.getMany<{ name: string }>(sql, [userId])
      return results.map(r => r.name)
    } catch (error) {
      logger.error('Failed to resolve user groups', error)
      return []
    }
  }

  /**
   * Check if a user has a specific permission.
   */
  static async userHasPermission(userId: string, permissionCode: string): Promise<boolean> {
    const permissions = await this.resolveUserPermissions(userId)
    if (permissions.includes('*:*') || permissions.includes('system:admin')) return true
    return permissions.includes(permissionCode)
  }

  /**
   * Invalidate cached permissions for a user.
   */
  static async invalidateUserCache(userId: string): Promise<void> {
    try {
      const cacheKey = `${this.CACHE_PREFIX}${userId}`
      await cache.delete(cacheKey)
    } catch {
      // Cache unavailable
    }
  }

  /**
   * Invalidate ALL user permission caches.
   */
  static async invalidateAllCaches(): Promise<void> {
    try {
      await cache.flush()
    } catch {
      // Cache unavailable
    }
  }
}
