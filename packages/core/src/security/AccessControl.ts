import { TenantContext } from '../database/tenant'
import { AccessDeniedError } from './errors'
import { logger } from '../logger'

export type CrudAction = 'create' | 'read' | 'update' | 'delete' | 'list' | 'export' | 'import'

const SUPERUSER_PERMISSIONS = ['*:*', 'system:admin']

/**
 * Model-level Access Control Layer.
 *
 * Enforces permission checks based on `{tableName}:{action}` codes stored
 * in the user's permissions array (resolved from groups → roles → permissions at login).
 *
 * Bypass conditions:
 * - No TenantContext active (system operations: seeding, migrations)
 * - No permissions array on context (backwards compat for dev)
 * - User has superuser permission ('*:*' or 'system:admin')
 */
export class AccessControl {
  /**
   * Check and throw if the current user lacks permission for this action.
   */
  static enforce(tableName: string, action: CrudAction): void {
    const tenant = TenantContext.getCurrentTenant()

    // No context = system operation (seeding, migrations) → allow
    if (!tenant) return

    // No permissions array = system/anonymous context → allow
    if (!tenant.permissions) return

    const required = `${tableName}:${action}`

    // Superuser bypass
    if (this.isSuperUser(tenant.permissions)) return

    // Check specific permission
    if (tenant.permissions.includes(required)) return

    // 'list' action also accepts 'read' permission
    if (action === 'list' && tenant.permissions.includes(`${tableName}:read`)) return

    // 'read' action also accepts 'list' permission
    if (action === 'read' && tenant.permissions.includes(`${tableName}:list`)) return

    logger.warn(`ACL denied: user ${tenant.userId} lacks permission ${required}`)
    throw new AccessDeniedError(`Access denied: missing permission '${required}'`)
  }

  /**
   * Non-throwing check — returns boolean.
   */
  static check(tableName: string, action: CrudAction): boolean {
    try {
      this.enforce(tableName, action)
      return true
    } catch {
      return false
    }
  }

  static isSuperUser(permissions: string[]): boolean {
    return SUPERUSER_PERMISSIONS.some(p => permissions.includes(p))
  }
}
