import { Request } from 'express'
import type { BaseModel } from '../../model/BaseModel'
import type { ApiOptions, PaginatedResponse, CursorResponse } from '../types'

export async function handleList(
  modelClass: typeof BaseModel,
  req: Request,
  options: ApiOptions
): Promise<PaginatedResponse | CursorResponse> {
  const queryOptions: Record<string, any> = {}
  const useCursor = !!(req.query.cursor_after || req.query.cursor_before)

  if (useCursor) {
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 100)
    queryOptions.cursor = {
      after: (req.query.cursor_after as string) || undefined,
      before: (req.query.cursor_before as string) || undefined,
      field: (req.query.cursor_field as string) || 'id',
    }
    queryOptions.limit = limit + 1 // fetch one extra to detect hasMore
  } else if (options.enablePagination) {
    const page = parseInt(req.query.page as string) || 1
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 100)
    queryOptions.limit = limit
    queryOptions.offset = (page - 1) * limit
  }

  // Sorting
  if (options.enableSorting && req.query.sort) {
    const sortFields = (req.query.sort as string).split(',')
    queryOptions.orderBy = sortFields.map((field: string) => {
      const isDesc = field.startsWith('-')
      const fieldName = isDesc ? field.slice(1) : field
      return { field: fieldName, direction: isDesc ? 'DESC' : 'ASC' }
    })
  }

  // Filtering
  if (options.enableFiltering) {
    const reserved = ['page', 'limit', 'sort', 'fields', 'cursor_after', 'cursor_before', 'cursor_field']
    const where: Record<string, any> = {}
    for (const [key, value] of Object.entries(req.query)) {
      if (!reserved.includes(key)) {
        where[key] = value
      }
    }
    if (Object.keys(where).length > 0) {
      queryOptions.where = where
    }
  }

  // Field selection
  if (req.query.fields) {
    queryOptions.select = (req.query.fields as string).split(',')
  }

  const records = await modelClass.findAll(queryOptions)

  if (useCursor) {
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 100)
    const hasMore = records.length > limit
    const data = hasMore ? records.slice(0, limit) : records

    return {
      success: true,
      data,
      meta: {
        hasMore,
        nextCursor: hasMore && data.length > 0 ? (data[data.length - 1] as any).id : null,
        prevCursor: data.length > 0 ? (data[0] as any).id : null,
        limit,
      },
    }
  }

  const total = options.enablePagination
    ? await modelClass.count(queryOptions.where || {})
    : records.length
  const limit = parseInt(req.query.limit as string) || 20

  return {
    success: true,
    data: records,
    meta: {
      total,
      page: parseInt(req.query.page as string) || 1,
      limit,
      pages: options.enablePagination ? Math.ceil(total / limit) : 1,
    },
  }
}
