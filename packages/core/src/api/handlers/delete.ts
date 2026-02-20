import { Request } from 'express'
import type { BaseModel } from '../../model/BaseModel'
import { RecordNotFoundError, ApiValidationError } from '../../security/errors'
import type { ApiResponse } from '../types'

export async function handleDelete(
  modelClass: typeof BaseModel,
  req: Request
): Promise<ApiResponse> {
  const { id } = req.params

  if (!id) {
    throw new ApiValidationError('ID parameter is required')
  }

  const existing = await modelClass.findById(id)
  if (!existing) {
    throw new RecordNotFoundError()
  }

  await modelClass.delete(id)

  return {
    success: true,
    message: 'Record deleted successfully',
  }
}
