import type { Express, Request, Response } from 'express'
import express from 'express'
import { logger } from '../logger'
import { ModelRegistry } from '../model/registry'
import {
  JsonRpcErrorCode,
  type JsonRpcRequest,
  type JsonRpcResponse,
  type JsonRpcSuccess,
  type JsonRpcFailure,
  type JsonRpcHandler,
  type JsonRpcServerOptions,
} from './types'

const DEFAULT_PATH = '/api/jsonrpc'

// Registry of registered methods.
const methods = new Map<string, JsonRpcHandler>()

function ok(id: any, result: any): JsonRpcSuccess {
  return { jsonrpc: '2.0', result, id: id ?? null }
}

function fail(id: any, code: number, message: string, data?: any): JsonRpcFailure {
  return { jsonrpc: '2.0', error: { code, message, ...(data !== undefined ? { data } : {}) }, id: id ?? null }
}

function resolveModel(name: string): any {
  if (!name || typeof name !== 'string') return null
  // Direct table-name lookup first.
  let M = ModelRegistry.get(name)
  if (M) return M
  // Case-insensitive table OR class-name fallback.
  const needle = name.toLowerCase()
  for (const [tableName, Model] of ModelRegistry.getAllModels()) {
    if (tableName.toLowerCase() === needle || (Model.name && Model.name.toLowerCase() === needle)) {
      return Model
    }
  }
  return null
}

// ─── Built-in Odoo-style model.* methods ────────────────────────────

const builtinMethods: Record<string, JsonRpcHandler> = {
  /**
   * model.search { model, domain?, limit?, offset?, order? } → record[]
   * Returns full records (alias of model.search_read with no fields filter).
   */
  'model.search': async (params) => {
    const M = resolveModel(params?.model)
    if (!M) throw notFound(`Unknown model: ${params?.model}`)
    return M.findAll({
      domain: params?.domain,
      where: params?.where,
      limit: params?.limit,
      offset: params?.offset,
      orderBy: params?.order || params?.orderBy,
    })
  },

  /**
   * model.search_read { model, domain?, fields?, limit?, offset?, order? } → record[]
   * Same as model.search but lets the caller restrict the returned columns.
   */
  'model.search_read': async (params) => {
    const M = resolveModel(params?.model)
    if (!M) throw notFound(`Unknown model: ${params?.model}`)
    return M.findAll({
      domain: params?.domain,
      where: params?.where,
      limit: params?.limit,
      offset: params?.offset,
      orderBy: params?.order || params?.orderBy,
      select: params?.fields,
    })
  },

  /**
   * model.read { model, ids, fields? } → record[]
   */
  'model.read': async (params) => {
    const M = resolveModel(params?.model)
    if (!M) throw notFound(`Unknown model: ${params?.model}`)
    const ids = Array.isArray(params?.ids) ? params.ids : params?.id ? [params.id] : []
    if (ids.length === 0) throw invalidParams('ids is required')
    const records: any[] = []
    for (const id of ids) {
      const r = await M.findById(id)
      if (r) records.push(r)
    }
    return records
  },

  /**
   * model.create { model, values } → record
   */
  'model.create': async (params) => {
    const M = resolveModel(params?.model)
    if (!M) throw notFound(`Unknown model: ${params?.model}`)
    if (!params?.values || typeof params.values !== 'object') throw invalidParams('values is required')
    return M.create(params.values)
  },

  /**
   * model.write { model, ids, values } → boolean
   */
  'model.write': async (params) => {
    const M = resolveModel(params?.model)
    if (!M) throw notFound(`Unknown model: ${params?.model}`)
    const ids = Array.isArray(params?.ids) ? params.ids : params?.id ? [params.id] : []
    if (ids.length === 0) throw invalidParams('ids is required')
    if (!params?.values || typeof params.values !== 'object') throw invalidParams('values is required')
    for (const id of ids) await M.update(id, params.values)
    return true
  },

  /**
   * model.unlink { model, ids } → boolean
   */
  'model.unlink': async (params) => {
    const M = resolveModel(params?.model)
    if (!M) throw notFound(`Unknown model: ${params?.model}`)
    const ids = Array.isArray(params?.ids) ? params.ids : params?.id ? [params.id] : []
    if (ids.length === 0) throw invalidParams('ids is required')
    for (const id of ids) await M.delete(id)
    return true
  },

  /**
   * model.execute { model, method, ids?, args?, kwargs? } → any
   * Invokes a static model action by name (e.g. 'activate', 'confirm').
   */
  'model.execute': async (params) => {
    const M = resolveModel(params?.model)
    if (!M) throw notFound(`Unknown model: ${params?.model}`)
    const methodName = params?.method
    if (!methodName || typeof methodName !== 'string') throw invalidParams('method is required')
    const fn = (M as any)[methodName]
    if (typeof fn !== 'function') throw notFound(`Method ${methodName} not found on ${M.name}`)
    const ids = Array.isArray(params?.ids) ? params.ids : []
    const extra = Array.isArray(params?.args) ? params.args : []
    return fn.call(M, ids, ...extra)
  },

  /**
   * model.search_count { model, domain?, where? } → number
   */
  'model.search_count': async (params) => {
    const M = resolveModel(params?.model)
    if (!M) throw notFound(`Unknown model: ${params?.model}`)
    return M.count(params?.where, params?.domain)
  },

  /**
   * model.fields_get { model } → schema
   */
  'model.fields_get': async (params) => {
    const M = resolveModel(params?.model)
    if (!M) throw notFound(`Unknown model: ${params?.model}`)
    return M.schema || {}
  },

  /**
   * system.listMethods → string[]
   * JSON-RPC introspection.
   */
  'system.listMethods': async () => {
    return Array.from(methods.keys()).sort()
  },

  /**
   * system.listModels → string[]
   */
  'system.listModels': async () => {
    return Array.from(ModelRegistry.getAllModels().keys()).sort()
  },
}

// ─── Error helpers ──────────────────────────────────────────────────

function notFound(message: string) {
  const e = new Error(message) as any
  e.code = JsonRpcErrorCode.NOT_FOUND
  return e
}
function invalidParams(message: string) {
  const e = new Error(message) as any
  e.code = JsonRpcErrorCode.INVALID_PARAMS
  return e
}

// ─── Mount ──────────────────────────────────────────────────────────

/**
 * Mount a JSON-RPC 2.0 endpoint that supports single and batched
 * requests, the standard error codes, and a built-in `model.*` API
 * over every registered BaseModel. Notifications (no `id`) get no
 * response, per spec.
 *
 *   mountJsonRpcServer(app)
 *
 * Auth is intentionally NOT wired here — mount this behind the same
 * `apiAuthenticate` middleware used for the REST router.
 */
export function mountJsonRpcServer(app: Express, options: JsonRpcServerOptions = {}): void {
  const path = options.path || DEFAULT_PATH

  if (options.builtins !== false) {
    for (const [name, handler] of Object.entries(builtinMethods)) {
      methods.set(name, handler)
    }
  }
  if (options.methods) {
    for (const [name, handler] of Object.entries(options.methods)) {
      methods.set(name, handler)
    }
  }

  const router = express.Router()
  router.use(express.json({ limit: '10mb' }))

  router.post('/', async (req: Request, res: Response) => {
    const body = req.body
    if (Array.isArray(body)) {
      if (body.length === 0) {
        res.json(fail(null, JsonRpcErrorCode.INVALID_REQUEST, 'Empty batch'))
        return
      }
      const results: JsonRpcResponse[] = []
      for (const r of body) {
        const out = await handleSingle(r, req)
        if (out) results.push(out)
      }
      // All-notifications batch ⇒ no response body per spec.
      if (results.length === 0) {
        res.status(204).end()
        return
      }
      res.json(results)
      return
    }
    const out = await handleSingle(body, req)
    if (!out) {
      res.status(204).end()
      return
    }
    res.json(out)
  })

  // GET on the JSON-RPC endpoint returns a small service descriptor — handy
  // for the dev panel and for a sanity check that the server is mounted.
  router.get('/', (_req, res) => {
    res.json({
      success: true,
      jsonrpc: '2.0',
      endpoint: path,
      methods: Array.from(methods.keys()).sort(),
      builtinPrefixes: ['model.', 'system.'],
    })
  })

  app.use(path, router)
  logger.info(`📡 JSON-RPC server mounted at ${path} (${methods.size} methods)`)
}

async function handleSingle(req: any, expressReq: any): Promise<JsonRpcResponse | null> {
  // Validate envelope shape
  if (!req || typeof req !== 'object' || Array.isArray(req)) {
    return fail(null, JsonRpcErrorCode.INVALID_REQUEST, 'Invalid request')
  }
  if (req.jsonrpc !== '2.0') {
    return fail(req.id ?? null, JsonRpcErrorCode.INVALID_REQUEST, 'jsonrpc must be "2.0"')
  }
  if (typeof req.method !== 'string') {
    return fail(req.id ?? null, JsonRpcErrorCode.INVALID_REQUEST, 'method must be a string')
  }

  const handler = methods.get(req.method)
  if (!handler) {
    if (req.id === undefined) return null // notification — silent
    return fail(req.id, JsonRpcErrorCode.METHOD_NOT_FOUND, `Method not found: ${req.method}`)
  }

  try {
    const result = await handler(req.params, { request: req as JsonRpcRequest, req: expressReq })
    if (req.id === undefined) return null // notification — silent
    return ok(req.id, result === undefined ? null : result)
  } catch (err: any) {
    if (req.id === undefined) return null
    const code = typeof err?.code === 'number' ? err.code : JsonRpcErrorCode.INTERNAL_ERROR
    return fail(req.id, code, err?.message || String(err))
  }
}

/**
 * Register a custom JSON-RPC method at runtime. Call this after
 * `mountJsonRpcServer` to extend the API from a module.
 *
 *   registerJsonRpcMethod('mailer.send', async (params, ctx) => { ... })
 */
export function registerJsonRpcMethod(name: string, handler: JsonRpcHandler): void {
  methods.set(name, handler)
}

export function unregisterJsonRpcMethod(name: string): boolean {
  return methods.delete(name)
}

export function listJsonRpcMethods(): string[] {
  return Array.from(methods.keys()).sort()
}
