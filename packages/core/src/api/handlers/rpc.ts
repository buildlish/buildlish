import { Request } from 'express'
import { ModelRegistry } from '../../model/registry'
import type { BaseModel } from '../../model/BaseModel'
import { handleList } from './list'
import { handleGetById } from './get'
import { handleCreate } from './create'
import { handleUpdate } from './update'
import { handleDelete } from './delete'
import { handleCount } from './count'
import { handleAction } from './action'
import { handleAggregate } from './aggregate'
import { handleOnchange } from './onchange'
import type { ApiOptions } from '../types'

// ── JSON-RPC 2.0 Types ────────────────────────────

export interface JsonRpcRequest {
  jsonrpc: '2.0'
  method: string
  params?: any
  id?: string | number | null
}

export interface JsonRpcError {
  code: number
  message: string
  data?: any
}

export interface JsonRpcResponse {
  jsonrpc: '2.0'
  result?: any
  error?: JsonRpcError
  id: string | number | null
}

// Standard error codes
const PARSE_ERROR = -32700
const INVALID_REQUEST = -32600
const METHOD_NOT_FOUND = -32601
const INVALID_PARAMS = -32602
const INTERNAL_ERROR = -32603

// ── Method implementations ─────────────────────────

type RpcMethod = (modelClass: typeof BaseModel, params: any, options: ApiOptions) => Promise<any>

const METHODS: Record<string, RpcMethod> = {
  findAll: async (modelClass, params, options) => {
    const fakeReq = {
      query: {
        page: params?.page,
        limit: params?.limit,
        sort: params?.sort,
        fields: Array.isArray(params?.fields) ? params.fields.join(',') : params?.fields,
        domain: params?.domain ? JSON.stringify(params.domain) : undefined,
        search: params?.search,
      },
      body: {},
      headers: {},
      params: {},
    } as unknown as Request
    return handleList(modelClass, fakeReq, options)
  },

  findById: async (modelClass, params) => {
    if (!params?.id) throw { code: INVALID_PARAMS, message: 'id is required' }
    const fakeReq = { params: { id: params.id }, query: {}, body: {}, headers: {} } as unknown as Request
    return handleGetById(modelClass, fakeReq)
  },

  create: async (modelClass, params, options) => {
    if (!params?.data) throw { code: INVALID_PARAMS, message: 'data object is required' }
    const fakeReq = { body: params.data, params: {}, query: {}, headers: {} } as unknown as Request
    return handleCreate(modelClass, fakeReq, options)
  },

  update: async (modelClass, params, options) => {
    if (!params?.id || !params?.data) throw { code: INVALID_PARAMS, message: 'id and data are required' }
    const fakeReq = { params: { id: params.id }, body: params.data, query: {}, headers: {} } as unknown as Request
    return handleUpdate(modelClass, fakeReq, options)
  },

  delete: async (modelClass, params) => {
    if (!params?.id) throw { code: INVALID_PARAMS, message: 'id is required' }
    const fakeReq = { params: { id: params.id }, query: {}, body: {}, headers: {} } as unknown as Request
    return handleDelete(modelClass, fakeReq)
  },

  count: async (modelClass, params, options) => {
    // handleCount uses req.query entries as column=value filters.
    // Convert domain array to flat filters, or pass nothing for unfiltered count.
    const query: Record<string, any> = {}
    if (params?.domain && Array.isArray(params.domain)) {
      for (const clause of params.domain) {
        if (Array.isArray(clause) && clause.length >= 3 && clause[1] === '=') {
          query[clause[0]] = clause[2]
        }
      }
    }
    const fakeReq = {
      query,
      body: {},
      headers: {},
      params: {},
    } as unknown as Request
    return handleCount(modelClass, fakeReq, options)
  },

  search: async (modelClass, params, options) => {
    const fakeReq = {
      query: {
        search: params?.query || params?.term,
        limit: params?.limit || 10,
        fields: Array.isArray(params?.fields) ? params.fields.join(',') : params?.fields,
      },
      body: {},
      headers: {},
      params: {},
    } as unknown as Request
    return handleList(modelClass, fakeReq, options)
  },

  aggregate: async (modelClass, params) => {
    const fakeReq = { body: params, params: {}, query: {}, headers: {} } as unknown as Request
    return handleAggregate(modelClass, fakeReq)
  },

  onchange: async (modelClass, params) => {
    const fakeReq = { body: params, params: {}, query: {}, headers: {} } as unknown as Request
    return handleOnchange(modelClass, fakeReq)
  },
}

// ── Execute a single RPC call ──────────────────────

async function executeRpc(
  rpcReq: JsonRpcRequest,
  options: ApiOptions
): Promise<JsonRpcResponse | null> {
  const isNotification = rpcReq.id === undefined || rpcReq.id === null

  if (rpcReq.jsonrpc !== '2.0') {
    if (isNotification) return null
    return { jsonrpc: '2.0', error: { code: INVALID_REQUEST, message: 'jsonrpc must be "2.0"' }, id: rpcReq.id ?? null }
  }

  if (!rpcReq.method || typeof rpcReq.method !== 'string') {
    if (isNotification) return null
    return { jsonrpc: '2.0', error: { code: INVALID_REQUEST, message: 'method is required' }, id: rpcReq.id ?? null }
  }

  // Parse method: "model.operation" or "model.action.methodName"
  const parts = rpcReq.method.split('.')
  if (parts.length < 2 || parts.length > 3) {
    if (isNotification) return null
    return {
      jsonrpc: '2.0',
      error: { code: METHOD_NOT_FOUND, message: `Invalid method format: ${rpcReq.method}. Use model.operation or model.action.method` },
      id: rpcReq.id ?? null,
    }
  }

  const modelName = parts[0]!.toLowerCase()
  let operation = parts[1]!
  let actionMethod: string | null = null

  // Handle "model.action.methodName"
  if (parts.length === 3 && parts[1] === 'action') {
    operation = 'action'
    actionMethod = parts[2]!
  }

  // Resolve model
  const modelClass = ModelRegistry.get(modelName)
  if (!modelClass) {
    if (isNotification) return null
    return {
      jsonrpc: '2.0',
      error: { code: METHOD_NOT_FOUND, message: `Model not found: ${modelName}` },
      id: rpcReq.id ?? null,
    }
  }

  // Handle server actions
  if (operation === 'action') {
    if (!actionMethod) {
      if (isNotification) return null
      return {
        jsonrpc: '2.0',
        error: { code: INVALID_PARAMS, message: 'Action method name required (model.action.methodName)' },
        id: rpcReq.id ?? null,
      }
    }
    try {
      const fakeReq = {
        params: { method: actionMethod },
        body: { ids: rpcReq.params?.ids || [], params: rpcReq.params?.params },
        query: {},
        headers: {},
      } as unknown as Request
      const result = await handleAction(modelClass, fakeReq)
      if (isNotification) return null
      return { jsonrpc: '2.0', result, id: rpcReq.id ?? null }
    } catch (error: any) {
      if (isNotification) return null
      return {
        jsonrpc: '2.0',
        error: { code: error.statusCode || INTERNAL_ERROR, message: error.message },
        id: rpcReq.id ?? null,
      }
    }
  }

  // Standard operations
  const handler = METHODS[operation]
  if (!handler) {
    if (isNotification) return null
    return {
      jsonrpc: '2.0',
      error: { code: METHOD_NOT_FOUND, message: `Unknown operation: ${operation}. Available: ${Object.keys(METHODS).join(', ')}` },
      id: rpcReq.id ?? null,
    }
  }

  try {
    const result = await handler(modelClass, rpcReq.params || {}, options)
    if (isNotification) return null
    return { jsonrpc: '2.0', result, id: rpcReq.id ?? null }
  } catch (error: any) {
    if (isNotification) return null
    const code = typeof error.code === 'number' ? error.code : INTERNAL_ERROR
    return {
      jsonrpc: '2.0',
      error: { code, message: error.message, data: error.details },
      id: rpcReq.id ?? null,
    }
  }
}

// ── Main handler ───────────────────────────────────

export async function handleRpc(req: Request, options: ApiOptions): Promise<any> {
  const body = req.body

  // JSON-RPC batch: array of requests
  if (Array.isArray(body)) {
    if (body.length === 0) {
      return { jsonrpc: '2.0', error: { code: INVALID_REQUEST, message: 'Empty batch' }, id: null }
    }
    if (body.length > 50) {
      return { jsonrpc: '2.0', error: { code: INVALID_REQUEST, message: 'Maximum 50 requests per batch' }, id: null }
    }
    const results = await Promise.all(body.map((r: JsonRpcRequest) => executeRpc(r, options)))
    // Filter out null (notification responses)
    return results.filter((r): r is JsonRpcResponse => r !== null)
  }

  // Single request
  if (!body || typeof body !== 'object') {
    return { jsonrpc: '2.0', error: { code: PARSE_ERROR, message: 'Invalid JSON' }, id: null }
  }

  return executeRpc(body, options)
}

// ── Introspection ──────────────────────────────────

export function listRpcMethods(): { methods: string[] } {
  const models = ModelRegistry.getAllModels()
  const methods: string[] = []

  for (const [modelName] of models) {
    for (const op of Object.keys(METHODS)) {
      methods.push(`${modelName}.${op}`)
    }
    methods.push(`${modelName}.action.<method>`)
  }

  return { methods }
}
