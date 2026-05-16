import type { Request, Response, NextFunction } from 'express'
import { ServiceRegistry } from './ServiceRegistry'
import { CircuitBreaker } from './CircuitBreaker'
import { TenantContext } from '../database/tenant'
import { logger } from '../logger'
import { randomUUID } from 'crypto'
import { injectTraceContext, extractTraceContext } from '../observability'

/**
 * Gateway proxy middleware — the core routing engine.
 *
 * Intercepts `/api/v1/:model` requests. If the model belongs to a remote
 * service, the request is proxied with:
 *   - X-* auth headers (pre-validated JWT context)
 *   - X-Request-Id / X-Span-Id for distributed tracing
 *   - Circuit breaker protection (fast-fail on unhealthy services)
 *   - Adaptive timeouts based on rolling response-time average
 */
export function gatewayProxy(internalSecret?: string) {
  const secret = internalSecret || process.env.INTERNAL_SECRET || ''

  return async (req: Request, res: Response, next: NextFunction) => {
    // Extract model name from URL: /api/v1/<modelname>/...
    const match = req.path.match(/^\/api\/v1\/([a-z_]+)/)
    if (!match) return next()

    const tableName = match[1]!
    if (ServiceRegistry.isLocalModel(tableName)) return next()

    // Enter the upstream caller's trace context (W3C traceparent) so any
    // span created by this proxy hop links as a child of the original.
    return extractTraceContext(req.headers as any, () => doProxy(req, res, next, secret, tableName))
  }
}

async function doProxy(
  req: Request,
  res: Response,
  next: NextFunction,
  secret: string,
  tableName: string,
): Promise<any> {
    const baseUrl = ServiceRegistry.getBaseUrlForModel(tableName)
    if (!baseUrl) return next()

    const serviceCode = ServiceRegistry.getServiceForModel(tableName)!

    // ── Circuit Breaker ──
    if (!CircuitBreaker.canRequest(serviceCode)) {
      const stats = CircuitBreaker.getStats(serviceCode)
      return res.status(503).json({
        success: false,
        error: `Service "${serviceCode}" circuit is ${stats.state}`,
        code: 'CIRCUIT_OPEN',
      })
    }

    // ── Distributed Tracing ──
    const traceId = (req.headers['x-request-id'] as string) || randomUUID()
    const spanId = randomUUID().slice(0, 16)
    res.setHeader('X-Request-Id', traceId)
    res.setHeader('X-Span-Id', spanId)

    // ── Build proxy request ──
    const targetUrl = `${baseUrl}${req.originalUrl}`
    const tenant = TenantContext.getCurrentTenant()
    const headers: Record<string, string> = {
      'content-type': req.headers['content-type'] || 'application/json',
      'accept': 'application/json',
      'x-request-id': traceId,
      'x-span-id': spanId,
      'x-forwarded-for': req.ip || req.socket.remoteAddress || '',
    }

    if (secret) headers['x-internal-secret'] = secret
    if (tenant?.tenantId) headers['x-tenant-id'] = tenant.tenantId
    if (tenant?.userId) headers['x-user-id'] = tenant.userId
    if (tenant?.locale) headers['x-locale'] = tenant.locale
    if (tenant?.companyId) headers['x-company-id'] = tenant.companyId
    if (tenant?.departmentId) headers['x-department-id'] = tenant.departmentId
    if (tenant?.branchId) headers['x-branch-id'] = tenant.branchId
    if (tenant?.permissions) headers['x-permissions'] = JSON.stringify(tenant.permissions)
    if (tenant?.groups) headers['x-groups'] = JSON.stringify(tenant.groups)

    // Propagate W3C trace context (traceparent + tracestate) to the
    // downstream service so it continues this trace as a child span.
    injectTraceContext(headers)

    // ── Adaptive timeout ──
    const rawAvg = CircuitBreaker.getStats(serviceCode).avgResponseMs
    const avgMs = Number.isFinite(rawAvg) ? rawAvg : 0
    const timeoutMs = Math.max(5_000, Math.min(avgMs > 0 ? avgMs * 3 : 30_000, 60_000))

    const startTime = Date.now()

    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), timeoutMs)

      const fetchOptions: RequestInit = {
        method: req.method,
        headers,
        signal: controller.signal,
      }

      if (['POST', 'PUT', 'PATCH'].includes(req.method) && req.body) {
        try {
          fetchOptions.body = JSON.stringify(req.body)
        } catch {
          return res.status(400).json({ success: false, error: 'Request body is not serializable' })
        }
      }

      const proxyRes = await fetch(targetUrl, fetchOptions)
      clearTimeout(timeout)

      const responseMs = Date.now() - startTime

      // Record in circuit breaker
      if (proxyRes.ok || proxyRes.status < 500) {
        CircuitBreaker.recordSuccess(serviceCode, responseMs)
      } else {
        CircuitBreaker.recordFailure(serviceCode)
      }

      // Forward response
      const contentType = proxyRes.headers.get('content-type') || ''

      if (contentType.includes('application/json')) {
        const data = await proxyRes.json()
        res.status(proxyRes.status).json(data)
      } else {
        const buffer = Buffer.from(await proxyRes.arrayBuffer())
        const disposition = proxyRes.headers.get('content-disposition')
        if (disposition) res.setHeader('Content-Disposition', disposition)
        res.setHeader('Content-Type', contentType)
        res.status(proxyRes.status).send(buffer)
      }
    } catch (err: any) {
      CircuitBreaker.recordFailure(serviceCode)

      if (err.name === 'AbortError') {
        logger.error(`[${traceId}] Proxy timeout for ${targetUrl} (${timeoutMs}ms)`)
        return res.status(504).json({
          success: false,
          error: 'Service request timed out',
          code: 'GATEWAY_TIMEOUT',
          traceId,
        })
      }

      logger.error(`[${traceId}] Proxy error for ${targetUrl}: ${err.message}`)
      res.status(502).json({
        success: false,
        error: 'Failed to reach service',
        code: 'BAD_GATEWAY',
        traceId,
      })
    }
}
