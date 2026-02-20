import type { BaseModel } from '../model/BaseModel'

export interface ApiOptions {
  prefix: string
  enableAuth: boolean
  enableValidation: boolean
  enablePagination: boolean
  enableSorting: boolean
  enableFiltering: boolean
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
