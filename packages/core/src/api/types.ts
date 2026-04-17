import type { BaseModel } from '../model/BaseModel'

export interface ApiOptions {
  prefix: string
  enableAuth: boolean
  enableValidation: boolean
  enablePagination: boolean
  enableSorting: boolean
  enableFiltering: boolean
  /** Default page size when client doesn't specify ?limit=. Falls back to 20. */
  defaultLimit?: number
}

export const DEFAULT_API_OPTIONS: ApiOptions = {
  prefix: '/api/v1',
  enableAuth: true,
  enableValidation: true,
  enablePagination: true,
  enableSorting: true,
  enableFiltering: true,
}

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
  message?: string
}

export interface PaginatedMeta {
  total: number
  page: number
  limit: number
  pages: number
}

export interface CursorMeta {
  hasMore: boolean
  nextCursor: string | null
  prevCursor: string | null
  limit: number
}

export interface PaginatedResponse<T = unknown> extends ApiResponse<T[]> {
  meta: PaginatedMeta
}

export interface CursorResponse<T = unknown> extends ApiResponse<T[]> {
  meta: CursorMeta
}

export interface HandlerContext {
  modelClass: typeof BaseModel
  options: ApiOptions
}

// ── Batch API types ────────────────────────────────

export interface BatchSubRequest {
  id: string
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  path: string
  body?: any
  headers?: Record<string, string>
  dependsOn?: string[]
}

export interface BatchSubResponse {
  id: string
  status: number
  body: any
}

// ── JSON-RPC 2.0 types ────────────────────────────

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
