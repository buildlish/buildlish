import type { FieldDefinition } from './types'
import { TenantContext } from '../../database/tenant'

/**
 * Transforms raw PostgreSQL rows into properly-cased model objects.
 * Handles translatable field resolution and virtual computed fields.
 */
export class RowTransformer {
  static transformRow<T>(modelClass: any, row: any): T {
    if (!row) return row
    const schema = modelClass.schema || {}
    const locale = TenantContext.getLocale()

    // Build lowercase → camelCase mapping from schema keys
    const columnToField: Record<string, string> = {}
    for (const field of Object.keys(schema)) {
      columnToField[field.toLowerCase()] = field
    }

    const result: any = {}
    for (const [key, value] of Object.entries(row)) {
      const fieldName = columnToField[key] || key
      const def = schema[fieldName]

      // Resolve translatable JSONB → plain string for current locale
      if (def?.translate && value !== null && value !== undefined && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
        const translations = value as Record<string, string>
        result[fieldName] = translations[locale] ?? translations['en_US'] ?? Object.values(translations)[0] ?? ''
        result[`${fieldName}__translations`] = translations
      } else {
        result[fieldName] = value
      }
    }

    // Resolve virtual computed fields (synchronous — no DB queries)
    for (const [fieldName, def] of Object.entries(schema) as [string, FieldDefinition][]) {
      if (def.compute && def.virtual) {
        const method = modelClass[def.compute]
        if (typeof method === 'function') {
          result[fieldName] = method.call(modelClass, result)
        }
      }
    }

    return result as T
  }

  static transformRows<T>(modelClass: any, rows: any[]): T[] {
    return rows.map(row => this.transformRow<T>(modelClass, row))
  }
}
