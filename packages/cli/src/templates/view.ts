export function viewTemplate(
  modelName: string,
  viewPrefix: string,
  fields: { name: string; type: string; label: string }[]
): string {
  const listFields = fields.slice(0, 8) // Show first 8 fields in list
  const formFields = fields

  const listFieldStr = listFields
    .map(f => `        ${f.name}: { type: '${mapFieldType(f.type)}', string: '${f.label}' },`)
    .join('\n')

  const formFieldStr = formFields
    .map(f => `        ${f.name}: { type: '${mapFieldType(f.type)}', string: '${f.label}' },`)
    .join('\n')

  return `export const ${viewPrefix}Views = [
  {
    id: '${viewPrefix}.list',
    model: '${modelName}',
    type: 'list',
    name: '${modelName} List',
    is_active: true,
    definition: {
      model: '${modelName}',
      type: 'list',
      fields: {
${listFieldStr}
      }
    }
  },
  {
    id: '${viewPrefix}.form',
    model: '${modelName}',
    type: 'form',
    name: '${modelName} Form',
    is_active: true,
    definition: {
      model: '${modelName}',
      type: 'form',
      fields: {
${formFieldStr}
      }
    }
  }
]
`
}

function mapFieldType(schemaType: string): string {
  const mapping: Record<string, string> = {
    string: 'string',
    text: 'text',
    integer: 'integer',
    float: 'float',
    decimal: 'float',
    bigint: 'integer',
    boolean: 'boolean',
    date: 'date',
    timestamptz: 'datetime',
    uuid: 'string',
    email: 'email',
    enum: 'enum',
    jsonb: 'json',
    many2one: 'many2one'
  }
  return mapping[schemaType] || 'string'
}

function toLabel(fieldName: string): string {
  return fieldName
    .replace(/([A-Z])/g, ' $1')
    .replace(/[_-]/g, ' ')
    .replace(/^\w/, c => c.toUpperCase())
    .trim()
}

export function generateFieldsFromSchema(schema: Record<string, any>): { name: string; type: string; label: string }[] {
  const skipFields = ['id', 'createdAt', 'updatedAt', 'deletedAt', 'createdBy', 'updatedBy', 'companyId']
  const fields: { name: string; type: string; label: string }[] = []

  for (const [name, def] of Object.entries(schema)) {
    if (skipFields.includes(name)) continue
    if (def.primary) continue

    fields.push({
      name,
      type: def.reference ? 'many2one' : def.type,
      label: def.string || toLabel(name)
    })
  }

  return fields
}
