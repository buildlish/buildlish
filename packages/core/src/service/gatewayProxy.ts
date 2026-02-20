import type { Request, Response, NextFunction } from 'express'
import { ServiceRegistry } from './ServiceRegistry'
import { TenantContext } from '../database/tenant'
import { logger } from '../logger'

/**
 * Gateway proxy middleware.
 *
 * Intercepts `/api/v1/:model` requests. If the model belongs to a remote
 * service, the request is proxied to that service with X-* auth headers.
 * Otherwise, the request falls through to the local handler.
 */
export function gatewayProxy(internalSecret?: string) {
  const secret = internalSecret || process.env.INTERNAL_SECRET || ''

  return async (req: Request, res: Response, next: NextFunction) => {
    // Extract model name from URL: /api/v1/<modelname>/...
    const match = req.path.match(/^\/api\/v1\/([a-z_]+)/)
    if (!match) return next()

    const tableName = match[1]!
    if (ServiceRegistry.isLocalModel(tableName)) return next()

    const baseUrl = ServiceRegistry.getBaseUrlForModel(tableName)
    if (!baseUrl) return next()

    // Check service health
    const serviceCode = ServiceRegistry.getServiceForModel(tableName)!
    const service = ServiceRegistry.getService(serviceCode)
    if (service && service.status === 'unhealthy') {
      return res.status(503).json({
        success: false,
        error: `Service "${serviceCode}" is unavailable`,
        code: 'SERVICE_UNAVAILABLE',
      })
    }

    // Build proxy URL — forward full path from /api/v1/...
    const proxyPath = req.originalUrl
    const targetUrl = `${baseUrl}${proxyPath}`

    // Build forwarded headers
    const tenant = TenantContext.getCurrentTenant()
    const headers: Record<string, string> = {
      'content-type': req.headers['content-type'] || 'application/json',
      'accept': 'application/json',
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

    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 30_000)

      const fetchOptions: RequestInit = {
        method: req.method,
        headers,
        signal: controller.signal,
      }

      // Forward body for methods that have one
      if (['POST', 'PUT', 'PATCH'].includes(req.method) && req.body) {
        fetchOptions.body = JSON.stringify(req.body)
      }

      const proxyRes = await fetch(targetUrl, fetchOptions)
      clearTimeout(timeout)

      // Forward status and content-type
      const contentType = proxyRes.headers.get('content-type') || ''

      if (contentType.includes('application/json')) {
        const data = await proxyRes.json()
        res.status(proxyRes.status).json(data)
      } else {
        // Binary response (PDF, CSV, etc.)
        const buffer = Buffer.from(await proxyRes.arrayBuffer())
        const disposition = proxyRes.headers.get('content-disposition')
        if (disposition) res.setHeader('Content-Disposition', disposition)
        res.setHeader('Content-Type', contentType)
        res.status(proxyRes.status).send(buffer)
      }
    } catch (err: any) {
      if (err.name === 'AbortError') {
        logger.error(`Proxy timeout for ${targetUrl}`)
        return res.status(504).json({
          success: false,
          error: 'Service request timed out',
          code: 'GATEWAY_TIMEOUT',
        })
      }

      logger.error(`Proxy error for ${targetUrl}: ${err.message}`)
      res.status(502).json({
        success: false,
        error: 'Failed to reach service',
        code: 'BAD_GATEWAY',
      })
    }
  }
}
