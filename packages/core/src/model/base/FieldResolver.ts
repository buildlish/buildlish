import type { FieldDefinition } from './types'

/**
 * Resolves stored computed fields and onchange handlers.
 * Used by BaseModel.create() and BaseModel.update().
 */
export class FieldResolver {
  /**
   * Resolves stored computed fields — recomputes fields whose `depends` intersect with changed fields.
   * On create (existing = null): compute all stored computed fields.
   * On update: only recompute if a dependency changed.
   */
  static async resolveStoredComputed(
    modelClass: any,
    data: Record<string, any>,
    existing: any | null
  ): Promise<Record<string, any>> {
    const schema = modelClass.schema || {}
    const result = { ...data }

    for (const [fieldName, def] of Object.entries(schema) as [string, FieldDefinition][]) {
      if (!def.compute || def.virtual) continue

      if (existing) {
        // On update: only recompute if a dependency changed
        if (!def.depends || def.depends.length === 0) continue
        const changed = Object.keys(data)
        const hasChangedDep = def.depends.some(dep => changed.includes(dep))
        if (!hasChangedDep) continue
      }

      // Build a merged record for the compute method
      const merged = existing ? { ...existing, ...result } : result

      const method = modelClass[def.compute]
      if (typeof method === 'function') {
        result[fieldName] = await method.call(modelClass, merged)
      }
    }

    return result
  }

  /**
   * Resolves onchange handlers for create — fires for all watched fields present in data.
   * User-explicit values always win (onchange doesn't overwrite fields the user set).
   */
  static async resolveOnchangeForCreate(
    modelClass: any,
    data: Record<string, any>
  ): Promise<Record<string, any>> {
    const onchange = modelClass.onchange || {}
    if (Object.keys(onchange).length === 0) return data

    const result = { ...data }

    for (const [watchedField, methodName] of Object.entries(onchange) as [string, string][]) {
      if (!(watchedField in data)) continue

      const method = modelClass[methodName]
      if (typeof method !== 'function') continue

      const extra = await method.call(modelClass, result, { [watchedField]: data[watchedField] })
      if (extra && typeof extra === 'object') {
        for (const [k, v] of Object.entries(extra)) {
          if (!(k in data)) {
            result[k] = v
          }
        }
      }
    }

    return result
  }

  /**
   * Resolves onchange handlers for update — fires only when watched field value differs from existing.
   * User-explicit values always win.
   */
  static async resolveOnchange(
    modelClass: any,
    data: Record<string, any>,
    existing: any
  ): Promise<Record<string, any>> {
    const onchange = modelClass.onchange || {}
    if (Object.keys(onchange).length === 0) return data

    const result = { ...data }

    for (const [watchedField, methodName] of Object.entries(onchange) as [string, string][]) {
      if (!(watchedField in data)) continue

      // Only fire if value actually changed
      if (existing && data[watchedField] === existing[watchedField]) continue

      const method = modelClass[methodName]
      if (typeof method !== 'function') continue

      const merged = { ...existing, ...result }
      const extra = await method.call(modelClass, merged, { [watchedField]: data[watchedField] })
      if (extra && typeof extra === 'object') {
        for (const [k, v] of Object.entries(extra)) {
          if (!(k in data)) {
            result[k] = v
          }
        }
      }
    }

    return result
  }
}
