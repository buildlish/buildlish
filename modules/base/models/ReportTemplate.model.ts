import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'report_templates',
  timestamps: true,
  softDelete: true,
  audit: true,
})
export class ReportTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    model: { type: 'string', required: true, length: 100 },
    type: {
      type: 'enum',
      enumName: 'report_template_type_enum',
      enum: ['table', 'document', 'visual', 'spreadsheet'],
      default: 'table',
    },
    description: { type: 'text' },
    definition: { type: 'json', default: '{}' },
    category: { type: 'string', length: 100, default: 'General' },
    isSystem: { type: 'boolean', default: false },
    module: { type: 'string', length: 100 },
    sortOrder: { type: 'integer', default: 10 },

    // Multi-model data sources (for visual/spreadsheet templates)
    models: { type: 'jsonb' },
    version: { type: 'integer', default: 1 },
    thumbnail: { type: 'text' },
    tags: { type: 'jsonb' },

    folderId: { type: 'uuid', reference: { table: 'report_folders', field: 'id', onDelete: 'SET NULL' } },
    paperSizeId: { type: 'uuid', reference: { table: 'paper_sizes', field: 'id', onDelete: 'SET NULL' } },

    companyId: { type: 'many2one', relation: 'companies' },
  }
}
