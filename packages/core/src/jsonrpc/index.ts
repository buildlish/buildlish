/**
 * JSON-RPC 2.0 server — single endpoint that exposes every BaseModel
 * via Odoo-style `model.*` methods, plus custom methods registered by
 * modules.
 *
 *   mountJsonRpcServer(app)              — mount at /api/jsonrpc
 *   registerJsonRpcMethod(name, handler) — add a method at runtime
 *
 * Built-in methods:
 *   model.search          { model, domain?, limit?, offset?, order? }
 *   model.search_read     { model, domain?, fields?, limit?, offset? }
 *   model.read            { model, ids, fields? }
 *   model.create          { model, values }
 *   model.write           { model, ids, values }
 *   model.unlink          { model, ids }
 *   model.execute         { model, method, ids?, args? }
 *   model.search_count    { model, domain? }
 *   model.fields_get      { model }
 *   system.listMethods
 *   system.listModels
 *
 * Supports batch requests (array of envelopes), notifications (no `id`),
 * and the standard JSON-RPC 2.0 error codes (-32700..-32603) plus
 * implementation-defined server errors (-32000..-32099).
 */
export {
  mountJsonRpcServer,
  registerJsonRpcMethod,
  unregisterJsonRpcMethod,
  listJsonRpcMethods,
} from './JsonRpcServer'
export { JsonRpcErrorCode } from './types'
export type {
  JsonRpcRequest,
  JsonRpcResponse,
  JsonRpcSuccess,
  JsonRpcFailure,
  JsonRpcHandler,
  JsonRpcContext,
  JsonRpcServerOptions,
} from './types'
