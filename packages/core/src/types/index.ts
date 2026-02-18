export interface BaseEntity {
  id: string
  createdAt: Date
  updatedAt: Date
  createdBy?: string | null
  updatedBy?: string | null
  deletedAt?: Date | null
}

export interface TenantEntity extends BaseEntity {
  tenantId: string
}

export interface User {
  id: string
  email: string
  name?: string | null
  role: string
  tenantId?: string
  permissions?: string[]
}

export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  error?: ApiError
  meta?: ApiMeta
}

export interface ApiError {
  code: string
  message: string
  details?: Record<string, any>
}

export interface ApiMeta {
  pagination?: PaginationMeta
  rateLimit?: RateLimitMeta
  performance?: PerformanceMeta
}

export interface PaginationMeta {
  page: number
  pageSize: number
  total: number
  totalPages: number
  hasNext: boolean
  hasPrevious: boolean
}

export interface RateLimitMeta {
  limit: number
  remaining: number
  reset: Date
}

export interface PerformanceMeta {
  duration: number
  queries: number
  cache: {
    hits: number
    misses: number
  }
}

export interface ValidationError {
  field: string
  message: string
  code?: string
}

export type SortDirection = 'asc' | 'desc'

export interface SortOptions {
  field: string
  direction: SortDirection
}

export interface FilterOptions {
  field: string
  operator: 'eq' | 'ne' | 'gt' | 'lt' | 'gte' | 'lte' | 'in' | 'nin' | 'contains' | 'startsWith' | 'endsWith'
  value: any
}

export interface QueryParams {
  page?: number
  pageSize?: number
  sort?: SortOptions[]
  filters?: FilterOptions[]
  search?: string
  include?: string[]
  select?: string[]
}

export interface AuditLogEntry {
  id: string
  entityType: string
  entityId: string
  action: string
  oldValue?: any
  newValue?: any
  metadata?: Record<string, any>
  userId?: string
  tenantId: string
  createdAt: Date
}

export interface Permission {
  id: string
  name: string
  resource: string
  action: string
  description?: string
}

export interface Role {
  id: string
  name: string
  description?: string
  permissions: Permission[]
  tenantId?: string
}

export interface Session {
  id: string
  userId: string
  token: string
  expiresAt: Date
  ipAddress?: string
  userAgent?: string
  createdAt: Date
  lastActivityAt: Date
}

export interface Tenant {
  id: string
  name: string
  slug: string
  status: 'active' | 'suspended' | 'cancelled'
  plan?: string
  metadata?: Record<string, any>
  createdAt: Date
  updatedAt: Date
}

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json }
  | Json[]

export type Nullable<T> = T | null

export type Optional<T> = T | undefined

export type MakeOptional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>

export type MakeRequired<T, K extends keyof T> = Omit<T, K> & Required<Pick<T, K>>