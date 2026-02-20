import type { Request, Response, NextFunction } from 'express'
import { TenantContext, TenantInfo } from '../database/tenant'

/**
 * Internal auth middleware for standalone services.
 *
 * Instead of verifying JWT tokens (the gateway already did that),
 * this reads tenant/user context from X-* headers set by the gateway proxy.
 */
export function internalAuthMiddleware(internalSecret?: string) {
  const secret = internalSecret || process.env.INTERNAL_SECRET

  return (req: Request, res: Response, next: NextFunction): void => {
    // Verify shared secret if configured
    if (secret) {
      const reqSecret = req.headers['x-internal-secret'] as string
      if (reqSecret !== secret) {
        res.status(403).json({
          success: false,
          error: 'Invalid internal secret',
          code: 'FORBIDDEN',
        })
        return
      }
    }

    // Build TenantInfo from gateway-forwarded headers
    const tenantId = (req.headers['x-tenant-id'] as string) || process.env.DEFAULT_TENANT_ID || '00000000-0000-0000-0000-000000000000'
    const userId = req.headers['x-user-id'] as string | undefined
    const locale = (req.headers['x-locale'] as string) || 'en_US'
    const companyId = req.headers['x-company-id'] as string | undefined
    const departmentId = req.headers['x-department-id'] as string | undefined
    const branchId = req.headers['x-branch-id'] as string | undefined

    // Parse JSON arrays
    let permissions: string[] = []
    let groups: string[] = []
    try {
      const permHeader = req.headers['x-permissions'] as string
      if (permHeader) permissions = JSON.parse(permHeader)
    } catch {}
    try {
      const groupHeader = req.headers['x-groups'] as string
      if (groupHeader) groups = JSON.parse(groupHeader)
    } catch {}

    const tenantInfo: TenantInfo = {
      tenantId,
      userId,
      permissions,
      groups,
      locale,
      companyId,
      departmentId,
      branchId,
    }

    // Wrap the rest of the request in TenantContext
    TenantContext.run(tenantInfo, () => {
      next()
    })
  }
}
