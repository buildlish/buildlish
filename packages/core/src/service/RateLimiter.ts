import type { Request, Response, NextFunction } from 'express'
import { cache } from '../cache/redis'

/**
 * Distributed rate limiter using Redis sliding window.
 *
 * Supports per-user, per-IP, and per-service limits. Works across
 * multiple gateway replicas because state lives in Redis.
 *
 * Falls back to no-op when Redis is unavailable (open by default — never
 * block legitimate traffic due to infrastructure issues).
 */

export interface RateLimitOptions {
  /** Max requests per window (default: 100) */
  maxRequests?: number
  /** Window size in seconds (default: 60) */
  windowSeconds?: number
  /** Key prefix (default: 'buildlish:ratelimit') */
  prefix?: string
  /** How to identify the client: 'user' | 'ip' | 'service' | custom fn */
  keyBy?: 'user' | 'ip' | 'service' | ((req: Request) => string)
  /** Optional per-route override: path pattern → { max, window } */
  routes?: Record<string, { maxRequests: number; windowSeconds: number }>
}

const DEFAULTS: Required<Omit<RateLimitOptions, 'routes' | 'keyBy'>> & { keyBy: string } = {
  maxRequests: 100,
  windowSeconds: 60,
  prefix: 'buildlish:ratelimit',
  keyBy: 'user',
}

export function rateLimiter(options?: RateLimitOptions) {
  const opts = { ...DEFAULTS, ...options }

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const client = cache.getClient()
    if (client.status !== 'ready') {
      // Redis down — fail open (don't block traffic)
      return next()
    }

    // Determine the client key
    let clientId: string
    if (typeof opts.keyBy === 'function') {
      clientId = opts.keyBy(req)
    } else if (opts.keyBy === 'ip') {
      clientId = (req.ip || req.socket.remoteAddress || 'unknown')
    } else if (opts.keyBy === 'service') {
      clientId = (req.headers['x-service-code'] as string) || 'unknown'
    } else {
      // 'user' — fall back to IP if no user
      clientId = (req.headers['x-user-id'] as string) || req.ip || 'unknown'
    }

    // Check for route-specific overrides
    let maxRequests = opts.maxRequests
    let windowSeconds = opts.windowSeconds
    if (options?.routes) {
      for (const [pattern, limits] of Object.entries(options.routes)) {
        if (req.path.startsWith(pattern)) {
          maxRequests = limits.maxRequests
          windowSeconds = limits.windowSeconds
          break
        }
      }
    }

    // Sanitize client ID to prevent Redis key injection
    clientId = clientId.replace(/[^a-zA-Z0-9_.\-:@]/g, '_').slice(0, 128)

    const key = `${opts.prefix}:${clientId}`
    const now = Date.now()
    const windowStart = now - windowSeconds * 1000

    try {
      const pipeline = client.pipeline()

      // Remove entries outside the current window
      pipeline.zremrangebyscore(key, 0, windowStart)
      // Count current entries
      pipeline.zcard(key)
      // Add current request
      pipeline.zadd(key, now.toString(), `${now}:${Math.random().toString(36).slice(2, 8)}`)
      // Set expiry on the key
      pipeline.expire(key, windowSeconds + 1)

      const results = await pipeline.exec()
      const currentCount = (results?.[1]?.[1] as number) || 0

      // Set rate limit headers (standard draft)
      res.setHeader('X-RateLimit-Limit', maxRequests)
      res.setHeader('X-RateLimit-Remaining', Math.max(0, maxRequests - currentCount - 1))
      res.setHeader('X-RateLimit-Reset', Math.ceil((now + windowSeconds * 1000) / 1000))

      if (currentCount >= maxRequests) {
        const retryAfter = Math.ceil(windowSeconds - (now - windowStart) / 1000)
        res.setHeader('Retry-After', retryAfter)
        res.status(429).json({
          success: false,
          error: 'Too many requests',
          code: 'RATE_LIMITED',
          retryAfter,
        })
        return
      }

      next()
    } catch {
      // Redis error — fail open
      next()
    }
  }
}
