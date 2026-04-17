import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'permissions',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class Permission extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 150 },
    code: { type: 'string', unique: true, required: true, length: 100 },
    resource: { type: 'string', required: true, length: 100 },
    action: { type: 'string', required: true, length: 50 },
    description: { type: 'text' },
    module: { type: 'string', length: 50, default: 'base' },

    is_active: { type: 'boolean', default: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['resource'] },
    { columns: ['resource', 'action'] },
    { columns: ['module'] },
  ]
}
