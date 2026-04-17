import { BaseSkill, type AgentContext, type SkillResult } from './BaseSkill'

export class DataSkill extends BaseSkill {
  readonly name = 'generate_data'
  readonly description = `Generate seed or demo data files for a Buildlish module. Data files export { model, noupdate, records } and are loaded by the module seeder. Each record can have an xmlid for cross-module references. Use noupdate: true for demo data that shouldn't be overwritten on re-seed. Foreign key references use the 'ref:module.xmlid' syntax (e.g., customerId: 'ref:base.company_acme'). Field values should match the model schema types. Call this tool once per data file (one model per file).`

  readonly inputSchema = {
    type: 'object',
    properties: {
      fileName: { type: 'string', description: 'File name without extension (e.g., "demo", "stages", "categories"). Output: data/<fileName>.ts' },
      model: { type: 'string', description: 'Table name the records belong to (e.g., "inv_products")' },
      noupdate: { type: 'boolean', description: 'If true, existing records (by xmlid) are never overwritten on re-seed. Default: true for demo data.', default: true },
      records: {
        type: 'array',
        description: 'Array of record objects. Each record is a plain object with field names as keys. Include xmlid for each record (e.g., "product_001"). FK references use ref:module.xmlid syntax.',
        items: { type: 'object' },
      },
    },
    required: ['fileName', 'model', 'records'],
  }

  async execute(input: Record<string, any>, context: AgentContext): Promise<SkillResult> {
    const { fileName, model, records } = input
    const noupdate = input.noupdate !== false

    // Validate
    const errors = this.validate(input, context)
    if (errors.length) {
      return {
        success: false,
        artifacts: [],
        message: `Data validation failed:\n${errors.join('\n')}\nPlease fix and try again.`,
      }
    }

    // Auto-generate xmlids if missing
    const prefix = fileName.replace(/[^a-z0-9]/gi, '_')
    for (let i = 0; i < records.length; i++) {
      if (!records[i].xmlid) {
        records[i].xmlid = `${prefix}_${String(i + 1).padStart(3, '0')}`
      }
    }

    const code = this.generateDataCode(model, noupdate, records)
    const filePath = `data/${fileName}.ts`

    return {
      success: true,
      artifacts: [{
        type: 'data',
        name: `${fileName}.ts`,
        filePath,
        content: code,
        language: 'typescript',
      }],
      contextUpdates: {
        dataFiles: [...context.dataFiles, filePath],
      },
      message: `Generated ${records.length} seed record(s) for ${model} → ${filePath}.`,
    }
  }

  private validate(input: Record<string, any>, context: AgentContext): string[] {
    const errors: string[] = []

    if (!input.fileName || typeof input.fileName !== 'string') {
      errors.push('- fileName is required (e.g., "demo", "stages")')
    }
    if (!input.model || typeof input.model !== 'string') {
      errors.push('- model (table name) is required')
    }
    if (!input.records || !Array.isArray(input.records) || input.records.length === 0) {
      errors.push('- records must be a non-empty array')
      return errors
    }

    // Check model exists in context
    const modelSpec = context.models.find(m => m.tableName === input.model)
    if (context.models.length > 0 && !modelSpec) {
      errors.push(`- Model "${input.model}" not found in generated models. Available: ${context.models.map(m => m.tableName).join(', ')}`)
    }

    // Validate records have valid field names (if model is in context)
    if (modelSpec) {
      const validFields = new Set([
        ...Object.keys(modelSpec.fields),
        'id', 'xmlid', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy',
      ])

      for (let i = 0; i < input.records.length; i++) {
        const record = input.records[i]
        for (const key of Object.keys(record)) {
          if (!validFields.has(key)) {
            errors.push(`- Record ${i}: field "${key}" not found in ${modelSpec.className} schema`)
          }
        }
      }
    }

    // Check for duplicate xmlids
    const xmlids = new Set<string>()
    for (let i = 0; i < input.records.length; i++) {
      const xmlid = input.records[i].xmlid
      if (xmlid) {
        if (xmlids.has(xmlid)) {
          errors.push(`- Duplicate xmlid "${xmlid}" in records`)
        }
        xmlids.add(xmlid)
      }
    }

    return errors
  }

  private generateDataCode(model: string, noupdate: boolean, records: any[]): string {
    const lines: string[] = []

    lines.push(`export default {`)
    lines.push(`  model: '${model}',`)
    lines.push(`  noupdate: ${noupdate},`)
    lines.push(`  records: [`)

    for (const record of records) {
      const entries = Object.entries(record)
      const parts: string[] = []

      for (const [key, value] of entries) {
        if (value === null || value === undefined) continue
        parts.push(`${key}: ${this.formatValue(value)}`)
      }

      lines.push(`    { ${parts.join(', ')} },`)
    }

    lines.push(`  ],`)
    lines.push(`}`)
    lines.push('')

    return lines.join('\n')
  }

  private formatValue(value: any): string {
    if (typeof value === 'string') {
      // Escape single quotes in strings
      const escaped = value.replace(/'/g, "\\'")
      return `'${escaped}'`
    }
    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value)
    }
    if (Array.isArray(value)) {
      return JSON.stringify(value)
    }
    if (typeof value === 'object') {
      return JSON.stringify(value)
    }
    return String(value)
  }
}
