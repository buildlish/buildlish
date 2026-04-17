import type { ValidationIssue } from './types'
import { ModelResolver } from './ModelResolver'

const NUMERIC_TYPES = new Set([
  'integer', 'bigint', 'smallint', 'decimal', 'numeric', 'real', 'float',
  'double', 'serial', 'bigserial', 'number', 'money',
])
const BOOLEAN_TYPES = new Set(['boolean'])
const SYSTEM_FIELDS = new Set([
  'id', 'created_at', 'updated_at', 'created_by', 'updated_by', 'deleted_at',
  'tenant_id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'deletedAt',
])

export class DataFileValidator {
  static validate(dataFiles: Array<{ filePath: string; data: any }>): ValidationIssue[] {
    const issues: ValidationIssue[] = []

    for (const { filePath, data } of dataFiles) {
      const prefix = `data[${filePath}]`

      if (!data || typeof data !== 'object') {
        issues.push({ severity: 'error', category: 'data', path: prefix, message: 'Data file has invalid format' })
        continue
      }

      if (!data.model) {
        issues.push({ severity: 'error', category: 'data', path: `${prefix}.model`, message: 'Data file is missing required "model"' })
        continue
      }

      const resolved = ModelResolver.resolve(data.model)
      if (!resolved) {
        issues.push({ severity: 'error', category: 'data', path: `${prefix}.model`, message: `Model "${data.model}" not found in ModelRegistry` })
        continue
      }

      if (!data.records || !Array.isArray(data.records)) {
        issues.push({ severity: 'error', category: 'data', path: `${prefix}.records`, message: 'Data file is missing "records" array' })
        continue
      }

      const { schema } = resolved
      const seenXmlIds = new Set<string>()

      for (let r = 0; r < data.records.length; r++) {
        const record = data.records[r]
        const rPath = `${prefix}.records[${r}]`

        // xmlid
        if (!record.xmlid || typeof record.xmlid !== 'string' || record.xmlid.trim() === '') {
          issues.push({ severity: 'error', category: 'data', path: `${rPath}.xmlid`, message: 'Record is missing required "xmlid"' })
        } else if (seenXmlIds.has(record.xmlid)) {
          issues.push({ severity: 'error', category: 'data', path: `${rPath}.xmlid`, message: `Duplicate xmlid: "${record.xmlid}"` })
        } else {
          seenXmlIds.add(record.xmlid)
        }

        // Field checks
        for (const [key, value] of Object.entries(record)) {
          if (key === 'xmlid') continue
          const fieldPath = `${rPath}.${key}`

          const schemaDef = schema[key]
          if (!schemaDef && !SYSTEM_FIELDS.has(key)) {
            issues.push({ severity: 'warning', category: 'data', path: fieldPath, message: `Field "${key}" not found in model schema for "${data.model}"` })
            continue
          }
          if (!schemaDef) continue

          // ref: format
          if (typeof value === 'string' && value.startsWith('ref:')) {
            if (!value.slice(4).includes('.')) {
              issues.push({ severity: 'error', category: 'data', path: fieldPath, message: `Invalid ref format: "${value}". Must be "ref:module.xmlid"` })
            }
            continue
          }

          // Loose type checking
          if (value !== null && value !== undefined) {
            if (NUMERIC_TYPES.has(schemaDef.type) && typeof value !== 'number') {
              issues.push({ severity: 'warning', category: 'data', path: fieldPath, message: `Expected number for "${key}" (type: ${schemaDef.type}), got ${typeof value}` })
            }
            if (BOOLEAN_TYPES.has(schemaDef.type) && typeof value !== 'boolean') {
              issues.push({ severity: 'warning', category: 'data', path: fieldPath, message: `Expected boolean for "${key}", got ${typeof value}` })
            }
            if (schemaDef.type === 'enum' && schemaDef.enum && Array.isArray(schemaDef.enum)) {
              if (typeof value === 'string' && !schemaDef.enum.includes(value)) {
                issues.push({ severity: 'warning', category: 'data', path: fieldPath, message: `Value "${value}" not in enum for "${key}": [${schemaDef.enum.join(', ')}]` })
              }
            }
          }
        }
      }
    }

    return issues
  }
}
