import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'paper_sizes',
  timestamps: true,
  softDelete: false,
  audit: false,
  acl: false,
})
export class PaperSize extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 50 },
    code: { type: 'string', required: true, unique: true, length: 20 },
    width: { type: 'decimal', precision: 7, scale: 2 },
    height: { type: 'decimal', precision: 7, scale: 2 },
    isDefault: { type: 'boolean', default: false },
    isSystem: { type: 'boolean', default: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
  ]
}
