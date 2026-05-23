/**
 * GrpcServer — generic gRPC server that dispatches every Invoke RPC to
 * the corresponding ModelRegistry entry. Mirrors the REST surface
 * exposed by ApiRouter so HTTP and gRPC are functionally equivalent.
 *
 *   createGrpcServer({ port: 50051, internalSecret: process.env.INTERNAL_SECRET })
 *
 * Auth: the InvokeRequest.context map carries the same X-* fields as
 * the HTTP gatewayProxy. The internal-secret entry is verified before
 * the call is dispatched. TenantContext is populated for the duration
 * of the call so models see the right user / tenant / company / etc.
 *
 * Tracing: the W3C traceparent travels as a grpc metadata key
 * ("traceparent") AND mirrored on InvokeRequest.traceparent. Both are
 * extracted so the server-side span is a child of the caller's.
 */
import * as grpc from '@grpc/grpc-js'
import { logger } from '../../logger'
import { ModelRegistry } from '../../model/registry'
import { TenantContext } from '../../database/tenant'
import { extractTraceContext, withSpan, SpanStatusCode } from '../../observability'
import { loadGatewayProto } from './loadProto'

export interface GrpcServerOptions {
  /** Port to listen on */
  port?: number
  /** Bind address — defaults to 0.0.0.0 */
  host?: string
  /** Shared internal-secret string; if set, every Invoke must include
   *  context.internal_secret with the matching value or the call is
   *  rejected with UNAUTHENTICATED (16). */
  internalSecret?: string
  /** Additional model→server method handlers (e.g. for actions) */
  extraHandlers?: Record<string, grpc.handleUnaryCall<any, any>>
}

export interface CreateGrpcServerResult {
  server: grpc.Server
  port: number
  shutdown: () => Promise<void>
}

/**
 * Create and start a gRPC server. Resolves once bound, with the actual
 * port (useful when port=0 to let the OS pick).
 */
export async function createGrpcServer(
  options: GrpcServerOptions = {},
): Promise<CreateGrpcServerResult> {
  const host = options.host || '0.0.0.0'
  const requestedPort = options.port ?? 50051
  const secret = options.internalSecret ?? process.env.INTERNAL_SECRET ?? ''

  const proto = loadGatewayProto()
  const server = new grpc.Server()

  server.addService(proto.Gateway.service, {
    Invoke: makeInvokeHandler(secret),
    ...(options.extraHandlers || {}),
  })

  const boundPort: number = await new Promise((resolve, reject) => {
    server.bindAsync(
      `${host}:${requestedPort}`,
      grpc.ServerCredentials.createInsecure(),
      (err, port) => {
        if (err) reject(err)
        else resolve(port)
      },
    )
  })

  // grpc-js auto-starts on bindAsync in v1.10+; older versions needed
  // an explicit server.start() call. We rely on the new behavior.
  logger.info(`gRPC server listening on ${host}:${boundPort}`)

  setLocalGrpcServer({ host, port: boundPort })

  return {
    server,
    port: boundPort,
    shutdown: () => {
      clearLocalGrpcServer()
      return new Promise<void>((resolve) =>
        server.tryShutdown(() => resolve()),
      )
    },
  }
}

// ─── Local server registry (for in-process callers like the dev panel) ───

interface LocalServerInfo {
  host: string
  port: number
}

let localServer: LocalServerInfo | null = null

function setLocalGrpcServer(info: LocalServerInfo): void {
  localServer = info
}

function clearLocalGrpcServer(): void {
  localServer = null
}

/**
 * Returns the host:port of the gRPC server running in this process, or
 * null if none. Use this from in-process clients (e.g. the dev panel's
 * gRPC proxy) so they always hit the actual bound port — important when
 * the preferred port was busy and the OS picked a different one.
 */
export function getLocalGrpcEndpoint(): string | null {
  if (!localServer) return null
  // Connect via loopback regardless of bind host (0.0.0.0 means "all").
  const host = localServer.host === '0.0.0.0' ? '127.0.0.1' : localServer.host
  return `${host}:${localServer.port}`
}

// ─── Handler ───────────────────────────────────────────────

function makeInvokeHandler(internalSecret: string): grpc.handleUnaryCall<any, any> {
  return async (call, callback) => {
    const req = call.request as {
      table: string
      op: string
      payload_json: string
      context: Record<string, string>
      traceparent: string
    }

    // ── Auth ──
    if (internalSecret) {
      const provided = req.context?.internal_secret || readMeta(call, 'x-internal-secret')
      if (provided !== internalSecret) {
        return callback({
          code: grpc.status.UNAUTHENTICATED,
          message: 'invalid internal_secret',
        } as any)
      }
    }

    // ── Trace context (metadata first, then payload-level fallback) ──
    const traceparent = readMeta(call, 'traceparent') || req.traceparent
    const headersForExtract = traceparent ? { traceparent } : {}

    extractTraceContext(headersForExtract, async () => {
      await withSpan(`grpc.invoke ${req.table}.${req.op}`, async (span) => {
        span.setAttributes({
          'rpc.system': 'grpc',
          'buildlish.table': req.table,
          'buildlish.op': req.op,
        })

        try {
          const payload = req.payload_json ? JSON.parse(req.payload_json) : {}
          const ctx = {
            tenantId: req.context?.tenant_id,
            userId: req.context?.user_id,
            companyId: req.context?.company_id,
            departmentId: req.context?.department_id,
            branchId: req.context?.branch_id,
            locale: req.context?.locale,
            permissions: parseJsonField(req.context?.permissions),
            groups: parseJsonField(req.context?.groups),
          }

          const result = await TenantContext.run(ctx as any, () =>
            dispatch(req.table, req.op, payload),
          )

          callback(null, {
            success: true,
            data_json: JSON.stringify(result ?? null),
            error: '',
            status: 200,
          })
        } catch (err: any) {
          span.recordException(err)
          span.setStatus({ code: SpanStatusCode.ERROR, message: err.message })

          // Map common errors to HTTP-style statuses
          const status = err?.status || (err?.code === 'NOT_FOUND' ? 404 : 500)
          callback(null, {
            success: false,
            data_json: '',
            error: err.message || 'gRPC invoke failed',
            status,
          })
        }
      })
    })
  }
}

// ─── Dispatch ──────────────────────────────────────────────

async function dispatch(table: string, op: string, payload: any): Promise<any> {
  const Model = ModelRegistry.get(table) as any
  if (!Model) {
    const e: any = new Error(`Model "${table}" not registered`)
    e.status = 404
    throw e
  }

  switch (op) {
    case 'findById':
      return Model.findById(payload?.id)
    case 'findAll':
      return Model.findAll(payload?.options ?? payload ?? {})
    case 'findOne':
      return Model.findOne(payload?.where ?? payload)
    case 'create':
      return Model.create(payload)
    case 'update':
      return Model.update(payload?.id, payload?.data ?? payload)
    case 'delete':
      return Model.delete(payload?.id, !!payload?.force)
    case 'count':
      return Model.count(payload?.where, payload?.domain)
    case 'action': {
      const method = payload?.method
      if (!method || typeof Model[method] !== 'function') {
        const e: any = new Error(`Action "${method}" not found on ${table}`)
        e.status = 404
        throw e
      }
      return Model[method](payload?.ids ?? [], payload?.params)
    }
    default: {
      // Static method passthrough (e.g. custom domain ops)
      if (typeof Model[op] === 'function') {
        return Model[op](payload)
      }
      const e: any = new Error(`Operation "${op}" not supported on ${table}`)
      e.status = 400
      throw e
    }
  }
}

// ─── Helpers ───────────────────────────────────────────────

function readMeta(call: grpc.ServerUnaryCall<any, any>, key: string): string | undefined {
  const v = call.metadata?.get(key)
  if (v && v.length > 0 && typeof v[0] === 'string') return v[0] as string
  return undefined
}

function parseJsonField(v: string | undefined): any {
  if (!v) return undefined
  try { return JSON.parse(v) } catch { return v }
}
