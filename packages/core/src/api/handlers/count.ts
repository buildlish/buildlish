import { Request } from 'express'
import type { BaseModel } from '../../model/BaseModel'
import type { ApiOptions, ApiResponse } from '../types'

export async function handleCount(
  modelClass: typeof BaseModel,
  req: Request,
  options: ApiOptions
): Promise<ApiResponse<{ count: number }>> {
  const where: Record<string, any> = {}

  if (options.enableFiltering) {
    for (const [key, value] of Object.entries(req.query)) {
      where[key] = value
    }
  }

  const count = await modelClass.count(where)

  return {
    success: true,
    data: { count },
  }
}
