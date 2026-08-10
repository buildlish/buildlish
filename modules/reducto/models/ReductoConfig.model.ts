import { BaseModel, Model } from '@buildlish/core'

/**
 * ReductoConfig — a reusable parse / extract / split / pipeline profile.
 *
 * One DocumentType can declare `extractionTemplate: { kind: 'reducto',
 * configCode: 'invoice_extract' }` and the provider looks up this row at
 * call time. That keeps the API options (chunking, OCR mode, schema,
 * split descriptions, prompts) out of the document_type.jsonb blob and
 * makes them searchable, editable, and shareable across types.
 *
 * `mode` controls which Reducto endpoint runs:
 *   - parse:    /parse  (chunks + content text + tables)
 *   - extract:  /extract (JSON Schema → structured fields)
 *   - split:    /split   (sections by description)
 *   - pipeline: /pipeline (parse → split → extract in one call)
 */
@Model({
  tableName: 'reducto_configs',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ReductoConfig extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, unique: true, length: 80 },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    mode: {
      type: 'enum',
      enumName: 'reducto_config_mode_enum',
      enum: ['parse', 'extract', 'split', 'pipeline'],
      required: true,
      default: 'parse',
    },

    // ─── Parse options (POST /parse) ────────────────────────────────
    // Sent verbatim as the `options` body field. Keys mirror Reducto's
    // OptionsConfig shape: ocr_mode, chunking, table_summary, etc.
    parseOptions: { type: 'jsonb' },
    /**
     * {
     *   ocr_mode: 'standard' | 'agentic',
     *   chunking: { chunk_mode: 'variable' | 'page' | 'section', chunk_size?: 1024 },
     *   table_summary: { enabled: true, prompt?: '…' },
     *   figure_summary: { enabled: true, prompt?: '…' },
     *   filter_blocks: ['Header','Footer'],
     *   force_url_result: false
     * }
     */

    // ─── Extract options (POST /extract) ────────────────────────────
    extractSchema: { type: 'jsonb' },                                            // JSON Schema for structured output
    extractSystemPrompt: { type: 'text' },                                       // optional instruction
    extractArrayMode: { type: 'boolean', default: false },                       // return [{...}, …] vs single object
    generateCitations: { type: 'boolean', default: false },                      // include page-level citations

    // ─── Split options (POST /split) ────────────────────────────────
    splitDescription: { type: 'jsonb' },                                         // [{name, description, partition_key?}]

    // ─── Field mapping (Reducto → DocumentFieldValue) ───────────────
    // When the documents-side provider runs, it maps the extract result
    // into DocumentFieldValue rows via the document type's fieldSchema.
    // This jsonb overrides the default key-by-key mapping when needed.
    fieldMapping: { type: 'jsonb' },
    /**
     * { sourceJsonPath: '$.invoice.total', targetFieldKey: 'invoice_total',
     *   valueType: 'currency_amount', currencyJsonPath: '$.invoice.currency' }[]
     */

    // ─── Linkage ───────────────────────────────────────────────────
    credentialId: { type: 'uuid', reference: { table: 'reducto_credentials', field: 'id', onDelete: 'SET NULL' } },

    // ─── Lifecycle ─────────────────────────────────────────────────
    isDefault: { type: 'boolean', default: false },
    isActive: { type: 'boolean', default: true, required: true },
    isSystem: { type: 'boolean', default: false },
    sequence: { type: 'integer', default: 100 },

    // ─── Telemetry (cached) ────────────────────────────────────────
    usageCount: { type: 'integer', default: 0 },
    lastUsedAt: { type: 'timestamptz' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['mode'] },
    { columns: ['isActive', 'isDefault'] },
  ]

  static async getByCode(code: string): Promise<any | null> {
    const rows: any[] = await this.findAll({ where: { code, isActive: true }, limit: 1 } as any).catch(() => [])
    return rows[0] || null
  }
}
