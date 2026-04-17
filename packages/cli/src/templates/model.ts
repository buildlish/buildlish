interface FieldDef {
  name: string
  type: string
  required?: boolean
  unique?: boolean
  reference?: { table: string; field: string }
}

export function modelTemplate(
  moduleName: string,
  modelName: string,
  tableName: string,
  fields: FieldDef[]
): string {
  const fieldLines = fields.map(f => {
    const parts: string[] = [`type: '${f.type}'`]
    if (f.required) parts.push('required: true')
    if (f.unique) parts.push('unique: true')
    if (f.reference) {
      parts.push(`reference: { table: '${f.reference.table}', field: '${f.reference.field}' }`)
    }
    return `    ${f.name}: { ${parts.join(', ')} },`
  }).join('\n')

  return `import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: '${tableName}',
  timestamps: true,
  softDelete: false,
  audit: true
})
export class ${modelName} extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

${fieldLines}

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static indexes = [
    // Add indexes here
  ]

  static relations = {
    // Add relations here
  }
}
`
}

export const FIELD_TYPES = [
  'string', 'text', 'integer', 'float', 'decimal', 'bigint',
  'boolean', 'date', 'timestamptz', 'uuid', 'email', 'enum',
  'jsonb', 'array', 'inet', 'point'
]
