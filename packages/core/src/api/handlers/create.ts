import { Request } from 'express'
import type { BaseModel } from '../../model/BaseModel'
import { ApiValidationError } from '../../security/errors'
import type { ApiOptions, ApiResponse } from '../types'

export async function handleCreate(
  modelClass: typeof BaseModel,
  req: Request,
  options: ApiOptions
): Promise<ApiResponse> {
  const data = req.body

  if (!data || Object.keys(data).length === 0) {
    throw new ApiValidationError('Request body is required')
  }

  if (options.enableValidation) {
    validateRequiredFields(modelClass, data)
  }

  const record = await modelClass.create(data)

  return {
    success: true,
    data: record,
    message: 'Record created successfully',
  }
}

function validateRequiredFields(modelClass: typeof BaseModel, data: Record<string, any>): void {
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
