import { ServiceRegistry } from './ServiceRegistry'
import { CircuitBreaker } from './CircuitBreaker'
import { TenantContext } from '../database/tenant'
import { logger } from '../logger'
import { randomUUID } from 'crypto'
import { injectTraceContext, withSpan, SpanStatusCode } from '../observability'

/**
 * RemoteService — typed HTTP client for service-to-service calls.
 *
 * The companion to gatewayProxy (which handles incoming requests). This
 * class handles **outgoing** internal calls: when code on the gateway
 * (or one microservice) needs to read/write a model that lives on
 * another microservice.
 *
 * Headers:
 *   • x-internal-secret      — same shared secret gatewayProxy validates
 *   • x-tenant-id, x-user-id — propagated from TenantContext
 *   • x-company-id, x-department-id, x-branch-id — propagated
 *   • x-locale, x-permissions, x-groups — propagated
 *   • x-request-id            — trace id (auto-generated, can be passed)
 *
 * Resilience:
 *   • CircuitBreaker per service (same instance as gatewayProxy uses)
 *   • Adaptive timeout based on rolling response-time average
 *   • Throws RemoteServiceError on non-2xx so callers can catch by code
 *
 * Usage:
 *   const lead = await RemoteService.json<Lead>('crm', 'GET',
 *     '/api/v1/crm_leads/abc-123')
 *
 *   const list = await RemoteService.json('crm', 'GET',
 *     '/api/v1/crm_leads?limit=10')
 *
 *   const created = await RemoteService.json('crm', 'POST',
 *     '/api/v1/crm_leads', { name: 'Acme' })
 */

export interface RemoteCallOptions {
  /** Override the service base URL (otherwise looked up via ServiceRegistry) */
  baseUrl?: string
  /** Override timeout in ms (otherwise adaptive — see CircuitBreaker) */
  timeoutMs?: number
  /** Trace id to propagate as X-Request-Id (auto-generated if omitted) */
  traceId?: string
  /** Extra headers (merged after the auto-headers) */
  headers?: Record<string, string>
  /** Internal secret override (default: process.env.INTERNAL_SECRET) */
  internalSecret?: string
}

export class RemoteServiceError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly service: string,
    public readonly path: string,
    public readonly body?: any,
  ) {
    super(message)
    this.name = 'RemoteServiceError'
  }
}

export class RemoteService {
  /** Resolve and validate the base URL for a service code */
  private static resolveBaseUrl(serviceCode: string, options?: RemoteCallOptions): string {
    if (options?.baseUrl) return options.baseUrl.replace(/\/$/, '')
    const entry = ServiceRegistry.getService(serviceCode)
    if (!entry) {
      throw new RemoteServiceError(
        `Service "${serviceCode}" is not registered`,
        503, serviceCode, '',
      )
    }
    return entry.manifest.baseUrl.replace(/\/$/, '')
  }

  /** Compute the adaptive timeout (same formula as gatewayProxy) */
  private static computeTimeout(serviceCode: string, override?: number): number {
    if (override !== undefined) return override
    const rawAvg = CircuitBreaker.getStats(serviceCode).avgResponseMs
    const avgMs = Number.isFinite(rawAvg) ? rawAvg : 0
    return Math.max(5_000, Math.min(avgMs > 0 ? avgMs * 3 : 30_000, 60_000))
  }

  /** Build the standard header set (auth, tenant context, tracing) */
  private static buildHeaders(traceId: string, options?: RemoteCallOptions): Record<string, string> {
    const secret = options?.internalSecret ?? process.env.INTERNAL_SECRET ?? ''
    const tenant = TenantContext.getCurrentTenant()
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      'accept': 'application/json',
      'x-request-id': traceId,
    }
    if (secret) headers['x-internal-secret'] = secret
    if (tenant?.tenantId)     headers['x-tenant-id']     = tenant.tenantId
    if (tenant?.userId)       headers['x-user-id']       = tenant.userId
    if (tenant?.locale)       headers['x-locale']        = tenant.locale
    if (tenant?.companyId)    headers['x-company-id']    = tenant.companyId
    if (tenant?.departmentId) headers['x-department-id'] = tenant.departmentId
    if (tenant?.branchId)     headers['x-branch-id']     = tenant.branchId
    if (tenant?.permissions)  headers['x-permissions']   = JSON.stringify(tenant.permissions)
    if (tenant?.groups)       headers['x-groups']        = JSON.stringify(tenant.groups)
    // Inject W3C traceparent / tracestate so the receiving service can
    // continue the trace as a child span of this caller.
    injectTraceContext(headers)
    return { ...headers, ...(options?.headers || {}) }
  }

  /**
   * Make an HTTP call to a registered service. Lower-level — returns the
   * raw Response. Most callers want `json()` instead.
   */
  static async fetch(
    serviceCode: string,
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    body?: any,
    options: RemoteCallOptions = {},
  ): Promise<Response> {
    return withSpan(`remote ${method} ${serviceCode}`, async (span) => {
      span.setAttributes({
        'rpc.system': 'http',
        'peer.service': serviceCode,
        'http.method': method,
        'http.route': path,
      })
      return this._doFetch(serviceCode, method, path, body, options, span)
    })
  }

  private static async _doFetch(
    serviceCode: string,
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    body: any | undefined,
    options: RemoteCallOptions,
    span: import('@opentelemetry/api').Span,
  ): Promise<Response> {
    if (!CircuitBreaker.canRequest(serviceCode)) {
      const stats = CircuitBreaker.getStats(serviceCode)
      throw new RemoteServiceError(
        `Service "${serviceCode}" circuit is ${stats.state}`,
        503, serviceCode, path,
      )
    }

    const baseUrl = this.resolveBaseUrl(serviceCode, options)
    const url = baseUrl + (path.startsWith('/') ? path : '/' + path)
    const traceId = options.traceId || randomUUID()
    const headers = this.buildHeaders(traceId, options)
    const timeoutMs = this.computeTimeout(serviceCode, options.timeoutMs)

    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    const startTime = Date.now()

    try {
      const init: RequestInit = { method, headers, signal: controller.signal }
      if (method !== 'GET' && method !== 'DELETE' && body !== undefined) {
        init.body = typeof body === 'string' ? body : JSON.stringify(body)
      }

      const res = await fetch(url, init)
      const responseMs = Date.now() - startTime

      span.setAttribute('http.url', url)
      span.setAttribute('http.status_code', res.status)
      span.setAttribute('http.duration_ms', responseMs)

      if (res.ok || res.status < 500) {
        CircuitBreaker.recordSuccess(serviceCode, responseMs)
      } else {
        CircuitBreaker.recordFailure(serviceCode)
        span.setStatus({ code: SpanStatusCode.ERROR, message: `HTTP ${res.status}` })
      }

      return res
    } catch (err: any) {
      CircuitBreaker.recordFailure(serviceCode)
      if (err.name === 'AbortError') {
        logger.error(`[remote:${serviceCode}] timeout ${method} ${url} (${timeoutMs}ms)`)
        throw new RemoteServiceError(
          `Service "${serviceCode}" request timed out after ${timeoutMs}ms`,
          504, serviceCode, path,
        )
      }
      logger.error(`[remote:${serviceCode}] ${method} ${url} failed: ${err.message}`)
      throw new RemoteServiceError(
        `Failed to reach service "${serviceCode}": ${err.message}`,
        502, serviceCode, path,
      )
    } finally {
      clearTimeout(timer)
    }
  }

  /**
   * Make an HTTP call and parse the JSON response. Throws
   * RemoteServiceError on non-2xx with the parsed body attached.
   */
  static async json<T = any>(
    serviceCode: string,
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    body?: any,
    options: RemoteCallOptions = {},
  ): Promise<T> {
    // Transport selection — if the manifest declares gRPC, route through
    // the gRPC client instead. The REST path → table/op mapping mirrors
    // the routes BaseModel uses, keeping HTTP and gRPC functionally
    // equivalent at the call site.
    const manifest = ServiceRegistry.getService(serviceCode)?.manifest as any
    if (manifest?.transport === 'grpc' && !options.baseUrl) {
      const mapped = mapRestToGrpc(method, path, body)
      if (mapped) {
        const { GrpcRemoteService } = await import('./grpc/GrpcRemoteService.js')
        return GrpcRemoteService.invoke<T>(
          serviceCode,
          mapped.table,
          mapped.op,
          mapped.payload,
          { internalSecret: options.internalSecret },
        )
      }
      // Fall through to HTTP for paths that don't fit the standard
      // model REST shape (custom endpoints, attachments, etc.).
    }

    const res = await this.fetch(serviceCode, method, path, body, options)

    let parsed: any = null
    const text = await res.text()
    if (text) {
      try { parsed = JSON.parse(text) } catch { parsed = text }
    }

    if (!res.ok) {
      const message = parsed?.error || parsed?.message || `HTTP ${res.status} on ${method} ${path}`
      throw new RemoteServiceError(message, res.status, serviceCode, path, parsed)
    }

    // Buildlish convention: { success, data, ... } — unwrap to T when present.
    // If the response doesn't follow the convention, return it as-is.
    if (parsed && typeof parsed === 'object' && 'success' in parsed && 'data' in parsed) {
      return parsed.data as T
    }
    return parsed as T
  }

  /** Convenience GET → parsed JSON */
  static get<T = any>(serviceCode: string, path: string, options?: RemoteCallOptions): Promise<T> {
    return this.json<T>(serviceCode, 'GET', path, undefined, options)
  }

  /** Convenience POST → parsed JSON */
  static post<T = any>(serviceCode: string, path: string, body?: any, options?: RemoteCallOptions): Promise<T> {
    return this.json<T>(serviceCode, 'POST', path, body, options)
  }

  /** Convenience PUT → parsed JSON */
  static put<T = any>(serviceCode: string, path: string, body?: any, options?: RemoteCallOptions): Promise<T> {
    return this.json<T>(serviceCode, 'PUT', path, body, options)
  }

  /** Convenience PATCH → parsed JSON */
  static patch<T = any>(serviceCode: string, path: string, body?: any, options?: RemoteCallOptions): Promise<T> {
    return this.json<T>(serviceCode, 'PATCH', path, body, options)
  }

  /** Convenience DELETE → parsed JSON */
  static delete<T = any>(serviceCode: string, path: string, options?: RemoteCallOptions): Promise<T> {
    return this.json<T>(serviceCode, 'DELETE', path, undefined, options)
  }
}

// ─── REST → gRPC mapping ────────────────────────────────────

/**
 * Maps the standard model-REST shape used by BaseModel:
 *   GET    /api/v1/{table}/{id}        → { table, op:'findById', payload:{ id } }
 *   POST   /api/v1/{table}/search      → { table, op:'findAll',  payload: body }
 *   POST   /api/v1/{table}/count       → { table, op:'count',    payload: body }
 *   POST   /api/v1/{table}             → { table, op:'create',   payload: body }
 *   PUT    /api/v1/{table}/{id}        → { table, op:'update',   payload:{ id, data: body } }
 *   DELETE /api/v1/{table}/{id}[?force]→ { table, op:'delete',   payload:{ id, force } }
 *
 * Returns null when the path doesn't match — caller falls through to HTTP.
 */
function mapRestToGrpc(
  method: string,
  path: string,
  body: any,
): { table: string; op: string; payload: any } | null {
  // Strip query string first
  const [pathOnly, qs = ''] = path.split('?')
  if (!pathOnly) return null

  const m = pathOnly.match(/^\/api\/v1\/([a-z_]+)(?:\/(.+))?$/)
  if (!m) return null
  const table = m[1]!
  const tail = m[2] // may be '<id>' or 'search' or 'count' or '<id>'

  if (method === 'GET' && tail && !tail.includes('/')) {
    return { table, op: 'findById', payload: { id: tail } }
  }
  if (method === 'POST' && tail === 'search') {
    return { table, op: 'findAll', payload: body ?? {} }
  }
  if (method === 'POST' && tail === 'count') {
    return { table, op: 'count', payload: body ?? {} }
  }
  if (method === 'POST' && !tail) {
    return { table, op: 'create', payload: body }
  }
  if (method === 'PUT' && tail && !tail.includes('/')) {
    return { table, op: 'update', payload: { id: tail, data: body } }
  }
  if (method === 'DELETE' && tail) {
    const force = /(?:^|&)force=true(?:&|$)/.test(qs)
    return { table, op: 'delete', payload: { id: tail, force } }
  }
  return null
}
