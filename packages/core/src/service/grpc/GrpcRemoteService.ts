/**
 * GrpcRemoteService — the gRPC equivalent of RemoteService.
 *
 * Mirrors the same surface (invoke / findById / findAll / create /
 * update / delete / count / findOne / action) so the unified
 * RemoteService can route calls based on the target service's manifest
 * without callers caring whether HTTP or gRPC was used under the hood.
 *
 * Resilience & tracing reuse the same primitives as the HTTP path:
 *   • CircuitBreaker per service
 *   • Adaptive deadline based on rolling response-time average
 *   • W3C traceparent propagation via grpc metadata
 *   • Same x-internal-secret + x-tenant-id + … context flow
 */
import * as grpc from '@grpc/grpc-js'
import { ServiceRegistry } from '../ServiceRegistry'
import { CircuitBreaker } from '../CircuitBreaker'
import { TenantContext } from '../../database/tenant'
import { logger } from '../../logger'
import { injectTraceContext, withSpan, SpanStatusCode } from '../../observability'
import { RemoteServiceError } from '../RemoteService'
import { getGrpcClient } from './GrpcClient'

export interface GrpcInvokeOptions {
  /** Override the gRPC endpoint (host:port) — otherwise looked up via manifest */
  endpoint?: string
  /** Override deadline in ms (otherwise adaptive) */
  timeoutMs?: number
  /** Internal secret override */
  internalSecret?: string
}

export class GrpcRemoteService {
  /**
   * Invoke the Gateway.Invoke RPC on the target service.
   * Returns the parsed `data` (or throws RemoteServiceError on failure).
   */
  static async invoke<T = any>(
    serviceCode: string,
    table: string,
    op: string,
    payload: any,
    options: GrpcInvokeOptions = {},
  ): Promise<T> {
    if (!CircuitBreaker.canRequest(serviceCode)) {
      const stats = CircuitBreaker.getStats(serviceCode)
      throw new RemoteServiceError(
        `Service "${serviceCode}" circuit is ${stats.state}`,
        503, serviceCode, `grpc:${table}.${op}`,
      )
    }

    const endpoint = options.endpoint || resolveEndpoint(serviceCode)
    const deadlineMs = computeDeadline(serviceCode, options.timeoutMs)

    return withSpan(`grpc.invoke ${serviceCode}.${table}.${op}`, async (span) => {
      span.setAttributes({
        'rpc.system': 'grpc',
        'rpc.service': 'buildlish.Gateway',
        'rpc.method': 'Invoke',
        'peer.service': serviceCode,
        'buildlish.table': table,
        'buildlish.op': op,
      })

      const startTime = Date.now()
      const client = getGrpcClient(endpoint)

      // Build context map mirroring the HTTP X-* headers
      const tenant = TenantContext.getCurrentTenant()
      const ctxMap: Record<string, string> = {}
      const secret = options.internalSecret ?? process.env.INTERNAL_SECRET ?? ''
      if (secret) ctxMap['internal_secret'] = secret
      if (tenant?.tenantId)     ctxMap['tenant_id']     = tenant.tenantId
      if (tenant?.userId)       ctxMap['user_id']       = tenant.userId
      if (tenant?.locale)       ctxMap['locale']        = tenant.locale
      if (tenant?.companyId)    ctxMap['company_id']    = tenant.companyId
      if (tenant?.departmentId) ctxMap['department_id'] = tenant.departmentId
      if (tenant?.branchId)     ctxMap['branch_id']     = tenant.branchId
      if (tenant?.permissions)  ctxMap['permissions']   = JSON.stringify(tenant.permissions)
      if (tenant?.groups)       ctxMap['groups']        = JSON.stringify(tenant.groups)

      // Inject W3C trace context — both as grpc metadata AND in the
      // payload's traceparent field so the receiver can use either.
      const headerCarrier: Record<string, string> = {}
      injectTraceContext(headerCarrier)
      const metadata = new grpc.Metadata()
      for (const [k, v] of Object.entries(headerCarrier)) metadata.set(k, v)
      if (secret) metadata.set('x-internal-secret', secret)

      const request = {
        table,
        op,
        payload_json: JSON.stringify(payload ?? null),
        context: ctxMap,
        traceparent: headerCarrier.traceparent || '',
      }

      return new Promise<T>((resolve, reject) => {
        const deadline = new Date(Date.now() + deadlineMs)
        client.Invoke(request, metadata, { deadline }, (err: any, res: any) => {
          const responseMs = Date.now() - startTime
          span.setAttribute('grpc.duration_ms', responseMs)

          if (err) {
            CircuitBreaker.recordFailure(serviceCode)
            span.setStatus({ code: SpanStatusCode.ERROR, message: err.message || 'gRPC error' })
            const status = err.code === grpc.status.DEADLINE_EXCEEDED ? 504
                         : err.code === grpc.status.UNAUTHENTICATED   ? 401
                         : err.code === grpc.status.NOT_FOUND         ? 404
                         : 502
            logger.error(`[grpc:${serviceCode}] ${table}.${op} failed: ${err.message}`)
            return reject(new RemoteServiceError(
              err.message || `gRPC error (${err.code})`,
              status, serviceCode, `${table}.${op}`,
            ))
          }

          if (!res?.success) {
            CircuitBreaker.recordFailure(serviceCode)
            span.setStatus({ code: SpanStatusCode.ERROR, message: res?.error || 'gRPC call failed' })
            return reject(new RemoteServiceError(
              res?.error || 'gRPC call failed',
              res?.status || 500, serviceCode, `${table}.${op}`,
            ))
          }

          CircuitBreaker.recordSuccess(serviceCode, responseMs)
          try {
            const parsed = res.data_json ? JSON.parse(res.data_json) : null
            resolve(parsed as T)
          } catch (e: any) {
            reject(new RemoteServiceError(
              `Failed to parse gRPC response: ${e.message}`,
              500, serviceCode, `${table}.${op}`,
            ))
          }
        })
      })
    })
  }

  // ─── Convenience wrappers mirroring REST shapes ──────────

  static findById<T = any>(svc: string, table: string, id: string, options?: GrpcInvokeOptions): Promise<T | null> {
    return this.invoke<T | null>(svc, table, 'findById', { id }, options)
  }
  static findAll<T = any>(svc: string, table: string, queryOptions: any = {}, options?: GrpcInvokeOptions): Promise<T[]> {
    return this.invoke<T[]>(svc, table, 'findAll', queryOptions, options)
  }
  static create<T = any>(svc: string, table: string, data: any, options?: GrpcInvokeOptions): Promise<T> {
    return this.invoke<T>(svc, table, 'create', data, options)
  }
  static update<T = any>(svc: string, table: string, id: string, data: any, options?: GrpcInvokeOptions): Promise<T | null> {
    return this.invoke<T | null>(svc, table, 'update', { id, data }, options)
  }
  static delete(svc: string, table: string, id: string, force = false, options?: GrpcInvokeOptions): Promise<boolean> {
    return this.invoke<boolean>(svc, table, 'delete', { id, force }, options)
  }
  static count(svc: string, table: string, where?: any, domain?: any, options?: GrpcInvokeOptions): Promise<number> {
    return this.invoke<number>(svc, table, 'count', { where, domain }, options)
  }
  static findOne<T = any>(svc: string, table: string, where: any, options?: GrpcInvokeOptions): Promise<T | null> {
    return this.invoke<T | null>(svc, table, 'findOne', { where }, options)
  }
}

// ─── Helpers ───────────────────────────────────────────────

function resolveEndpoint(serviceCode: string): string {
  const entry = ServiceRegistry.getService(serviceCode)
  if (!entry) {
    throw new RemoteServiceError(
      `Service "${serviceCode}" is not registered`,
      503, serviceCode, 'grpc',
    )
  }
  const mf = entry.manifest as any
  // Prefer explicit grpcEndpoint, then host+grpcPort, then baseUrl host + grpcPort.
  if (mf.grpcEndpoint) return mf.grpcEndpoint
  if (mf.grpcPort) {
    try {
      const u = new URL(entry.manifest.baseUrl)
      return `${u.hostname}:${mf.grpcPort}`
    } catch {
      return `localhost:${mf.grpcPort}`
    }
  }
  throw new RemoteServiceError(
    `Service "${serviceCode}" has no grpcPort / grpcEndpoint in its manifest`,
    503, serviceCode, 'grpc',
  )
}

function computeDeadline(serviceCode: string, override?: number): number {
  if (override !== undefined) return override
  const rawAvg = CircuitBreaker.getStats(serviceCode).avgResponseMs
  const avgMs = Number.isFinite(rawAvg) ? rawAvg : 0
  return Math.max(5_000, Math.min(avgMs > 0 ? avgMs * 3 : 30_000, 60_000))
}
