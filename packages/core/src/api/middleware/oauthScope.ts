import { Request, Response, NextFunction } from 'express'

/**
 * Middleware to enforce OAuth2 scopes on API routes.
 * Regular JWT tokens (no `scopes` field) pass through with full access.
 * OAuth2 tokens must have the required scope or a parent scope.
 */
export function requireScope(requiredScope: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user
    if (!user) {
      return res.status(401).json({ success: false, error: 'Authentication required' })
    }

    // Regular JWT (no scopes) — full access
    if (!user.scopes || !user.type?.startsWith('oauth2_')) {
      return next()
    }

    const scopes: string[] = user.scopes || []
    const baseScope = requiredScope.split(':')[0]!

    if (scopes.includes('admin') || scopes.includes(requiredScope) || scopes.includes(baseScope)) {
      return next()
    }

    return res.status(403).json({
      success: false,
      error: 'insufficient_scope',
      error_description: `Required scope: ${requiredScope}`,
    })
  }
}
