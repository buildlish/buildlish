/**
 * Express middleware that consumes a quota per request. Two flavours:
 *
 *   • `apiRateLimit(resource, opts?)` — counts every request as one
 *     unit. The classic "X requests per minute" gate.
 *
 *   • `apiQuota(resource, amount, opts?)` — variable cost per request;
 *     `amount` can be a fixed number OR a function of the request
 *     (useful for "weighted" endpoints — search counts 5, list counts
 *     1, etc.).
 *
 * Behavior on quota exceeded:
 *   • Returns HTTP 429 with `Retry-After` (seconds until window reset)
 *   • Body: `{ ok: false, error: 'quota_exceeded', resource, ... }`
 *   • Adds `X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`
 *     headers on EVERY response (the standard headers, even on success,
 *     so clients can self-pace).
 *
 * Tenant resolution: pulls `req.tenantId` (set by an upstream auth
 * middleware) or falls back to header `x-tenant-id`. Requests without
 * a tenant are exempt — quotas are per-tenant by definition.
 */
import type { Request, Response, NextFunction } from '@buildlish/core'
import { QuotaService } from './service.js'

type AmountFn = (req: Request) => number

export interface RateLimitOpts {
  /** Override extraction of the tenant id from the request. */
  tenantIdFrom?: (req: Request) => string | null | undefined
  /** Skip the gate when this returns true (e.g. for health checks). */
  skip?: (req: Request) => boolean
}

const tenantOf = (req: Request, override?: RateLimitOpts['tenantIdFrom']): string | null => {
  if (override) return override(req) ?? null
  const r = req as any
  return r.tenantId || r.user?.tenantId || (req.headers['x-tenant-id'] as string) || null
}

function setHeaders(res: Response, check: { limit: number; consumed: number; remaining: number; resetsInSec?: number }) {
  if (!isFinite(check.limit)) return
  res.setHeader('X-RateLimit-Limit', String(check.limit))
  res.setHeader('X-RateLimit-Remaining', String(check.remaining))
  if (check.resetsInSec) res.setHeader('X-RateLimit-Reset', String(check.resetsInSec))
}

export function apiRateLimit(resource: string, opts: RateLimitOpts = {}) {
  return apiQuota(resource, 1, opts)
}

export function apiQuota(resource: string, amount: number | AmountFn, opts: RateLimitOpts = {}) {
  return async (req: Request, res: Response, next: NextFunction): Promise<any> => {
    if (opts.skip?.(req)) return next()
    const tenantId = tenantOf(req, opts.tenantIdFrom)
    if (!tenantId) return next()

    const cost = typeof amount === 'function' ? amount(req) : amount
    try {
      const result = await QuotaService.consume(tenantId, resource, {
        amount: cost,
        actorUserId: (req as any).user?.id,
        metadata: { path: req.path, method: req.method },
      })

      setHeaders(res, result)

      if (!result.ok && result.enforcement !== 'soft') {
        if (result.resetsInSec) res.setHeader('Retry-After', String(result.resetsInSec))
        return res.status(429).json({
          ok: false,
          error: 'quota_exceeded',
          resource,
          limit: result.limit,
          consumed: result.consumed,
          retryAfterSec: result.resetsInSec,
        })
      }
      return next()
    } catch (err: any) {
      // Quota service down should NOT block traffic — fail open.
      // Log loudly so an operator notices.
      // eslint-disable-next-line no-console
      console.warn('[quotas.middleware] check failed, failing open:', err?.message)
      return next()
    }
  }
}
