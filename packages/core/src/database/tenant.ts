import { AsyncLocalStorage } from 'async_hooks'
import { db as _db } from './connection'

export interface TenantInfo {
  tenantId: string
  userId?: string
  permissions?: string[]
  groups?: string[]
  locale?: string
  companyId?: string
  departmentId?: string
  branchId?: string
  /** Active persona code for this request. Used to scope view overrides,
   *  filter menus, and resolve persona-specific record rules. */
  personaCode?: string
  /** Persona's shell code — informational; the frontend uses this to choose
   *  the React shell on first paint. */
  personaShellCode?: string
}

class TenantContextManager {
  private storage = new AsyncLocalStorage<TenantInfo>()

  run<T>(tenantInfo: TenantInfo, callback: () => T): T {
    return this.storage.run(tenantInfo, callback)
  }

  async runAsync<T>(
    tenantInfo: TenantInfo,
    callback: () => Promise<T>
  ): Promise<T> {
    return this.storage.run(tenantInfo, callback)
  }

  getCurrentTenant(): TenantInfo | undefined {
    return this.storage.getStore()
  }

  getTenantId(): string {
    const tenant = this.getCurrentTenant()
    if (!tenant?.tenantId) {
      if (process.env.NODE_ENV === 'development') {
        // Return default tenant in development
        return process.env.DEFAULT_TENANT_ID || '00000000-0000-0000-0000-000000000000'
      }
      throw new Error('No tenant context available')
    }
    return tenant.tenantId
  }

  getUserId(): string | undefined {
    return this.getCurrentTenant()?.userId
  }

  getLocale(): string {
    return this.getCurrentTenant()?.locale || 'en_US'
  }

  hasPermission(permission: string): boolean {
    const tenant = this.getCurrentTenant()
    return tenant?.permissions?.includes(permission) ?? false
  }

  getPersonaCode(): string | undefined {
    return this.getCurrentTenant()?.personaCode
  }

  getPersonaShellCode(): string | undefined {
    return this.getCurrentTenant()?.personaShellCode
  }

  setTenant(tenantInfo: TenantInfo): void {
    // For testing and initial setup
    (this.storage as any)._store = tenantInfo
  }

  clear(): void {
    (this.storage as any)._store = undefined
  }
}

export const TenantContext = new TenantContextManager()