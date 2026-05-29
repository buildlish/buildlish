import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import { config } from '../../config'
import { TenantContext } from '../../database/tenant'
import { logger } from '../../logger'

export interface AuthenticatedApiRequest extends Request {
  user?: any
  tenantId?: string
}

/**
 * Authentication middleware for auto-generated API routes.
 * Verifies JWT token and wraps the request handler in TenantContext
 * with the user's permissions, companyId, departmentId, and branchId.
 */
export const apiAuthenticate = async (
  req: AuthenticatedApiRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractToken(req)

    if (!token) {
      res.status(401).json({ success: false, error: 'Authentication required' })
      return
    }

    const secret = config.get('JWT_SECRET')
    const payload = jwt.verify(token, secret) as any
    req.user = payload

    // When TENANT_STRATEGY=database, tenantId comes from subdomain (tenantResolver middleware).
    // When TENANT_STRATEGY=row, tenantId comes from JWT payload.
    const tenantId = config.getTenantStrategy() === 'database'
      ? ((req as any).tenantId || payload.tenantId)
      : payload.tenantId
    req.tenantId = tenantId

    TenantContext.run(
      {
        tenantId,
        userId: payload.userId,
        permissions: payload.permissions,
        groups: payload.groups,
        locale: (req.headers['x-locale'] as string)?.replace('-', '_') || undefined,
        companyId: payload.companyId,
        departmentId: payload.departmentId,
        branchId: payload.branchId,
      },
      () => next()
    )
  } catch (error) {
    logger.warn('API authentication failed:', (error as Error).message)
    res.status(401).json({ success: false, error: 'Invalid or expired token' })
  }
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.substring(7)
  }
  // No `?token=` fallback. Browser-direct fetches (window.open, <a href>,
  // <img src>) use short-lived signed URLs issued by the relevant route
  // handler — see MediaUrlSigner for the download path. Putting the raw
  // JWT in a URL would leak it to access logs and history.
  return (req.cookies?.token as string) || null
}
