import { BaseModel, Model } from '@tedred/core'

@Model({
  tableName: 'crm_tags',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class CrmTag extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', required: true, unique: true, length: 50 },
    color: { type: 'string', length: 20 },

    is_active: { type: 'boolean', default: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['code'] },
  ]
}
