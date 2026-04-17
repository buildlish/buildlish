import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'roles',
  acl: false,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false
})
export class Role extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', unique: true, required: true, length: 50 },
    description: { type: 'text' },

    is_active: { type: 'boolean', default: true },
    sequence: { type: 'integer', default: 10 },
    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },

    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' }
  }

  static indexes = [
    { columns: ['code'] },
  ]
}
