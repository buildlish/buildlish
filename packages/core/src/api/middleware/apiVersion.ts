import { Request, Response, NextFunction } from 'express'

const CURRENT_VERSION = 'v1'

/**
 * Adds API version header to all responses.
 */
export const apiVersionHeader = (
  _req: Request,
  res: Response,
  next: NextFunction
): void => {
  res.setHeader('X-API-Version', CURRENT_VERSION)
  next()
}

/**
 * Rewrites legacy /api/data/* requests to /api/v1/* for backwards compatibility.
 * Only rewrites paths that don't already include a version prefix.
 */
export const apiVersionRewrite = (
  req: Request,
  _res: Response,
  next: NextFunction
): void => {
  // Skip paths that already have a version prefix or are auth/docs paths
  const skipPrefixes = ['/v1', '/auth', '/docs']
  if (skipPrefixes.some(prefix => req.path.startsWith(prefix))) {
    next()
    return
  }

  // Rewrite to /v1 prefix
  req.url = `/v1${req.url}`
  next()
}
