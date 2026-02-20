import { Request } from 'express'
import type { BaseModel } from '../../model/BaseModel'
import { ApiValidationError } from '../../security/errors'
import type { ApiOptions, ApiResponse } from '../types'

interface BulkResult {
  data: any
  error?: string
}

export async function handleBulkOperation(
  modelClass: typeof BaseModel,
  req: Request,
  options: ApiOptions
): Promise<ApiResponse> {
  const { operation, data } = req.body

  if (!operation) {
    throw new ApiValidationError('Operation type is required')
  }

  if (!data || !Array.isArray(data)) {
    throw new ApiValidationError('Data array is required')
  }

  const results: any[] = []
  const errors: BulkResult[] = []

  switch (operation) {
    case 'create':
      for (const item of data) {
        try {
          if (options.enableValidation) {
            validateBulkItem(modelClass, item)
          }
          const record = await modelClass.create(item)
          results.push(record)
        } catch (error) {
          errors.push({ data: item, error: (error as Error).message })
        }
      }
      break

    case 'update':
      for (const item of data) {
        try {
          if (!item.id) {
            throw new ApiValidationError('ID is required for update operations')
          }
          const record = await modelClass.update(item.id, item)
          results.push(record)
        } catch (error) {
          errors.push({ data: item, error: (error as Error).message })
        }
      }
      break

    case 'delete':
      for (const item of data) {
        try {
          const id = typeof item === 'string' ? item : item.id
          if (!id) {
            throw new ApiValidationError('ID is required for delete operations')
          }
          await modelClass.delete(id)
          results.push({ id, deleted: true })
        } catch (error) {
          errors.push({ data: item, error: (error as Error).message })
        }
      }
      break

    default:
      throw new ApiValidationError(`Unsupported bulk operation: ${operation}`)
  }

  return {
    success: errors.length === 0,
    data: results,
    error: errors.length > 0 ? `${errors.length} operation(s) failed` : undefined,
    message: `Bulk ${operation} completed. ${results.length} successful, ${errors.length} failed.`,
  }
}

function validateBulkItem(modelClass: typeof BaseModel, data: Record<string, any>): void {
  const schema = modelClass.schema

  for (const [fieldName, fieldDef] of Object.entries(schema) as [string, any][]) {
    if (
      fieldDef.required &&
      !fieldDef.primary &&
      !fieldDef.default &&
      (data[fieldName] === undefined || data[fieldName] === null || data[fieldName] === '')
    ) {
      throw new ApiValidationError(`Required field '${fieldName}' is missing`)
    }
  }
}
