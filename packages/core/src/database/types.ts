// Prisma client removed — using raw pg driver
// import type { PrismaClient } from '@prisma/client'

export type DatabaseTransaction = any

export interface QueryOptions {
  where?: Record<string, any>
  select?: Record<string, boolean>
  include?: Record<string, boolean | object>
  orderBy?: Record<string, 'asc' | 'desc'>
  take?: number
  skip?: number
  cursor?: Record<string, any>
}

export interface PaginatedResult<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  hasNext: boolean
  hasPrevious: boolean
}

export interface AuditFields {
  createdAt: Date
  updatedAt: Date
  createdBy?: string
  updatedBy?: string
  deletedAt?: Date | null
}

export interface TenantFields {
  tenantId: string
}