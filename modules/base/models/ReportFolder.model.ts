import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'report_folders',
  timestamps: true,
  softDelete: true,
  audit: true,
})
export class ReportFolder extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', required: true, unique: true, length: 50 },
    description: { type: 'text' },
    icon: { type: 'string', length: 50, default: 'folder' },
    color: { type: 'string', length: 20 },
    module: { type: 'string', length: 50 },
    sequence: { type: 'integer', default: 10 },
    parentId: { type: 'uuid', reference: { table: 'report_folders', field: 'id', onDelete: 'SET NULL' } },
    isSystem: { type: 'boolean', default: false },

    companyId: { type: 'many2one', relation: 'companies' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },

    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['parentId'] },
    { columns: ['module'] },
  ]
}
