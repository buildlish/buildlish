import { Request } from 'express'
import type { BaseModel } from '../../model/BaseModel'
import { RecordNotFoundError, ApiValidationError } from '../../security/errors'
import type { ApiOptions, ApiResponse } from '../types'

export async function handleUpdate(
  modelClass: typeof BaseModel,
  req: Request,
  options: ApiOptions
): Promise<ApiResponse> {
  const { id } = req.params
  const data = req.body

  if (!id) {
    throw new ApiValidationError('ID parameter is required')
  }

  if (!data || Object.keys(data).length === 0) {
    throw new ApiValidationError('Request body is required')
  }

  const existing = await modelClass.findById(id)
  if (!existing) {
    throw new RecordNotFoundError()
  }

  if (options.enableValidation) {
    validateRequiredFieldsForUpdate(modelClass, data)
  }

  const record = await modelClass.update(id, data)

  return {
    success: true,
    data: record,
    message: 'Record updated successfully',
  }
}

export async function handlePartialUpdate(
  modelClass: typeof BaseModel,
  req: Request
): Promise<ApiResponse> {
  const { id } = req.params
  const data = req.body

  if (!id) {
    throw new ApiValidationError('ID parameter is required')
  }

  if (!data || Object.keys(data).length === 0) {
    throw new ApiValidationError('Request body is required')
  }

  const existing = await modelClass.findById(id)
  if (!existing) {
    throw new RecordNotFoundError()
  }

  const record = await modelClass.update(id, data)

  return {
    success: true,
    data: record,
    message: 'Record updated successfully',
  }
}

function validateRequiredFieldsForUpdate(modelClass: typeof BaseModel, data: Record<string, any>): void {
  const schema = modelClass.schema

  for (const [fieldName, fieldDef] of Object.entries(schema) as [string, any][]) {
    if (fieldDef.required && fieldName in data) {
      if (data[fieldName] === null || data[fieldName] === '' || data[fieldName] === undefined) {
        throw new ApiValidationError(`Required field '${fieldName}' cannot be empty`)
      }
    }
  }
}
