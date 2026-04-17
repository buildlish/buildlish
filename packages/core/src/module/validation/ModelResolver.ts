import { ModelRegistry } from '../../model/registry'
import { BaseModel } from '../../model/BaseModel'

export interface ResolvedModel {
  tableName: string
  modelClass: any
  schema: Record<string, any>
}

/**
 * Resolves model names (PascalCase class names or table names) to ModelRegistry entries.
 * Checks both ModelRegistry (explicit registration) and BaseModel.models (@Model decorator).
 * Mirrors the resolution logic in viewEnricher.ts resolveModelClass().
 */
export class ModelResolver {
  /** Merge both registries into a single map for lookup */
  private static getModels(): Map<string, any> {
    const merged = new Map<string, any>()
    // BaseModel.models (populated by @Model decorator)
    const bmModels = (BaseModel as any).models as Map<string, any> | undefined
    if (bmModels) {
      for (const [k, v] of bmModels) merged.set(k, v)
    }
    // ModelRegistry (populated by explicit registration)
    for (const [k, v] of ModelRegistry.getAllModels()) merged.set(k, v)
    return merged
  }

  static resolve(modelName: string): ResolvedModel | undefined {
    const models = this.getModels()

    // 1. Try by class name (e.g. "Company", "CrmLead")
    for (const [tableName, modelClass] of models) {
      if (modelClass.name === modelName || modelClass.name?.toLowerCase() === modelName.toLowerCase()) {
        return { tableName, modelClass, schema: modelClass.schema || {} }
      }
    }

    // 2. Try by table name (e.g. "companies", "crm_leads")
    for (const [tableName, modelClass] of models) {
      if (tableName === modelName || tableName === modelName.toLowerCase()) {
        return { tableName, modelClass, schema: modelClass.schema || {} }
      }
      if (typeof modelClass.getTableName === 'function') {
        try {
          const tn = modelClass.getTableName()
          if (tn === modelName || tn === modelName.toLowerCase()) {
            return { tableName, modelClass, schema: modelClass.schema || {} }
          }
        } catch {}
      }
    }

    // 3. Lowercase + pluralize fallback
    const lower = modelName.toLowerCase()
    const match = models.get(lower) || models.get(lower + 's')
    if (match) {
      const tn = models.has(lower) ? lower : lower + 's'
      return { tableName: tn, modelClass: match, schema: match.schema || {} }
    }

    return undefined
  }

  /**
   * Returns a schema resolver function compatible with validateDomain().
   */
  static getSchemaResolver(): (tableName: string) => { schema: Record<string, any> } | undefined {
    return (tableName: string) => {
      const resolved = ModelResolver.resolve(tableName)
      return resolved ? { schema: resolved.schema } : undefined
    }
  }
}
