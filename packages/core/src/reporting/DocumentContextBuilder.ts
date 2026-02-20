import { BaseModel } from '../model/BaseModel'
import { ModelRegistry } from '../model/registry'
import { TenantContext } from '../database/tenant'
import { logger } from '../logger'
import type { DocumentTemplateDefinition, DocumentContext } from './document-types'

/**
 * Builds a data context from a record + template context map.
 * Auto-fetches the record, company, and all relations specified in the template.
 */
export class DocumentContextBuilder {
  /**
   * Build the full context for a document template.
   */
  static async build(
    modelClass: typeof BaseModel,
    recordId: string,
    template: DocumentTemplateDefinition
  ): Promise<DocumentContext> {
    // 1. Fetch the main record
    const record = await modelClass.findById(recordId, { acl: false } as any)
    if (!record) {
      throw new Error(`Record ${recordId} not found in ${modelClass.getTableName()}`)
    }

    // 2. Fetch the company from tenant context
    let company: Record<string, any> = {}
    const tenantInfo = TenantContext.getCurrentTenant()
    if (tenantInfo?.companyId) {
      const companyModel = ModelRegistry.get('companies')
      if (companyModel) {
        const companyRecord = await companyModel.findById(tenantInfo.companyId, { acl: false } as any)
        if (companyRecord) {
          company = companyRecord as Record<string, any>
        }
      }
    }

    // 3. Resolve relations from template.context map
    const relations = (modelClass as any).relations || {}
    const schema = modelClass.schema || {}
    const resolved: Record<string, any> = {}

    for (const [contextKey, fieldOrRelation] of Object.entries(template.context || {})) {
      try {
        // Check if it maps to a named relation
        const relation = relations[fieldOrRelation]
        if (relation) {
          resolved[contextKey] = await this.resolveRelation(
            relation, record as Record<string, any>, fieldOrRelation
          )
          continue
        }

        // Check if it maps to a FK field in schema (e.g., 'customerId' → reference.table)
        const fieldDef = schema[fieldOrRelation]
        if (fieldDef?.reference?.table) {
          const relModel = ModelRegistry.get(fieldDef.reference.table)
          if (relModel) {
            const fkValue = (record as any)[fieldOrRelation]
            if (fkValue) {
              const relRecord = await relModel.findById(fkValue, { acl: false } as any)
              resolved[contextKey] = relRecord || {}
            } else {
              resolved[contextKey] = {}
            }
          }
          continue
        }

        // Check if it matches a hasMany relation by scanning relations
        const hasMany = Object.values(relations).find(
          (r: any) => r.type === 'hasMany' && fieldOrRelation === Object.keys(relations).find(
            k => relations[k] === r
          )
        )
        if (hasMany) {
          resolved[contextKey] = await this.resolveRelation(
            hasMany, record as Record<string, any>, fieldOrRelation
          )
          continue
        }

        // Fallback: treat as a direct field value
        resolved[contextKey] = (record as any)[fieldOrRelation]
      } catch (err) {
        logger.warn(`DocumentContextBuilder: failed to resolve context key '${contextKey}':`, err)
        resolved[contextKey] = fieldOrRelation === 'lines' ? [] : {}
      }
    }

    // 4. Resolve currency if template specifies one
    let currency: DocumentContext['currency'] = undefined
    if (template.currency?.field) {
      const currencyId = (record as any)[template.currency.field]
      if (currencyId) {
        const currencyModel = ModelRegistry.get('currencies')
        if (currencyModel) {
          const cur = await currencyModel.findById(currencyId, { acl: false } as any) as any
          if (cur) {
            currency = {
              code: cur.code,
              symbol: cur.symbol || cur.code,
              position: cur.symbolPosition === 'after' ? 'after' : 'before',
              decimals: cur.decimals ?? 2,
            }
          }
        }
      }
    }

    return {
      record: record as Record<string, any>,
      company,
      currency,
      ...resolved,
    }
  }

  /**
   * Resolve a single relation (belongsTo or hasMany).
   */
  private static async resolveRelation(
    relation: any,
    record: Record<string, any>,
    _relationName: string
  ): Promise<any> {
    if (relation.type === 'belongsTo') {
      const fkValue = record[relation.foreignKey]
      if (!fkValue) return {}

      // Find the related model by class name → look up all models to find matching one
      const relModel = this.findModelByClassName(relation.model)
      if (!relModel) return {}

      const relRecord = await relModel.findById(fkValue, { acl: false } as any)
      return relRecord || {}
    }

    if (relation.type === 'hasMany') {
      const relModel = this.findModelByClassName(relation.model)
      if (!relModel) return []

      const rows = await relModel.findAll({
        where: { [relation.foreignKey]: record.id },
        orderBy: { sequence: 'asc' },
      } as any)
      return rows || []
    }

    return {}
  }

  /**
   * Find a model class by its class name (e.g. 'SalesOrderLine').
   * Scans all registered models since registry keys are table names.
   */
  private static findModelByClassName(className: string): typeof BaseModel | undefined {
    // First try direct table name lookup (in case className is already a table name)
    const direct = ModelRegistry.get(className)
    if (direct) return direct

    // Scan all models and match by constructor name
    for (const [_tableName, modelClass] of ModelRegistry.getAllModels()) {
      if (modelClass.name === className) {
        return modelClass
      }
    }

    return undefined
  }
}
