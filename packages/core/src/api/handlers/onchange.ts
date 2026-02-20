import { Request } from 'express'
import { BaseModel, FieldDefinition } from '../../model/BaseModel'
import { ApiValidationError } from '../../security/errors'

/**
 * Execute onchange handlers for a model.
 * POST /api/v1/:model/onchange
 * Body: { record: Record<string, any>, changes: Record<string, any> }
 *
 * Returns computed values that should be merged into the form.
 */
export async function handleOnchange(modelClass: typeof BaseModel, req: Request) {
  const { record, changes } = req.body || {}

  if (!record || typeof record !== 'object') {
    throw new ApiValidationError('record must be an object')
  }

  if (!changes || typeof changes !== 'object' || Object.keys(changes).length === 0) {
    throw new ApiValidationError('changes must be a non-empty object')
  }

  const onchange = (modelClass as any).onchange || {}
  const values: Record<string, any> = {}

  // Merge changes into record for onchange methods
  const merged = { ...record, ...changes }

  for (const [watchedField, methodName] of Object.entries(onchange) as [string, string][]) {
    if (!(watchedField in changes)) continue

    const method = (modelClass as any)[methodName]
    if (typeof method !== 'function') continue

    const extra = await method.call(modelClass, merged, { [watchedField]: changes[watchedField] })
    if (extra && typeof extra === 'object') {
      Object.assign(values, extra)
    }
  }

  // Also resolve virtual computed fields on the merged record
  const schema = (modelClass as any).schema || {}
  for (const [fieldName, def] of Object.entries(schema) as [string, FieldDefinition][]) {
    if (def.compute && def.virtual) {
      const method = (modelClass as any)[def.compute]
      if (typeof method === 'function') {
        values[fieldName] = method.call(modelClass, { ...merged, ...values })
      }
    }
  }

  return {
    success: true,
    data: { values },
  }
}
