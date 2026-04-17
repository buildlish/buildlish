import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'import_mappings',
  timestamps: true,
  softDelete: true,
  audit: false,
})
export class ImportMapping extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    model: { type: 'string', required: true, length: 100 },
    mappings: { type: 'jsonb', required: true },
    options: { type: 'jsonb' },
    isDefault: { type: 'boolean', default: false },
    module: { type: 'string', length: 50 },

    companyId: { type: 'many2one', relation: 'companies' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
  }

  static indexes = [
    { columns: ['model'] },
  ]
}
