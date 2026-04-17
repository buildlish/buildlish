import { Request } from 'express'
import type { BaseModel } from '../../model/BaseModel'
import { RecordNotFoundError } from '../../security/errors'
import type { ApiResponse } from '../types'
import { expandForeignKeys } from './list'

export async function handleGetById(
  modelClass: typeof BaseModel,
  req: Request
): Promise<ApiResponse> {
  const { id } = req.params

  if (!id) {
    throw new RecordNotFoundError('ID parameter is required')
  }

  const record = await modelClass.findById(id)

  if (!record) {
    throw new RecordNotFoundError()
  }

  const [expanded] = await expandForeignKeys(modelClass, [record as any])

  return {
    success: true,
    data: expanded,
  }
}
