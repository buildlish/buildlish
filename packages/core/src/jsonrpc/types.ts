/** JSON-RPC 2.0 standard error codes. */
export const JsonRpcErrorCode = {
  PARSE_ERROR: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL_ERROR: -32603,
  // Implementation-defined server errors: -32000 to -32099
  UNAUTHORIZED: -32001,
  FORBIDDEN: -32002,
  NOT_FOUND: -32003,
} as const

export interface JsonRpcRequest {
  jsonrpc: '2.0'
  method: string
  params?: any
  /** id absent ⇒ notification (no response). */
  id?: string | number | null
}

export interface JsonRpcSuccess {
  jsonrpc: '2.0'
  result: any
  id: string | number | null
}

export interface JsonRpcFailure {
  jsonrpc: '2.0'
  error: {
    code: number
    message: string
    data?: any
  }
  id: string | number | null
}

export type JsonRpcResponse = JsonRpcSuccess | JsonRpcFailure

export type JsonRpcHandler = (params: any, context: JsonRpcContext) => any | Promise<any>

export interface JsonRpcContext {
  request: JsonRpcRequest
  /** Express req — handlers can read tenant headers, auth, etc. */
  req: any
}

export interface JsonRpcServerOptions {
  /** URL path. Defaults to `/api/jsonrpc`. */
  path?: string
  /** Built-in `model.*` methods are registered by default. Set to false to disable. */
  builtins?: boolean
  /** Extra methods to register alongside the built-ins. */
  methods?: Record<string, JsonRpcHandler>
}
