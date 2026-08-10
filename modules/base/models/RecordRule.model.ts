import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'record_rules',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
})
export class RecordRule extends BaseModel {
  static schema = {
    id: { type: 'uuid' as const, primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string' as const, required: true, length: 255 },
    model: { type: 'string' as const, required: true, length: 255, index: true },
    group_id: {
      type: 'uuid' as const,
      required: true,
      reference: { table: 'groups', field: 'id', onDelete: 'CASCADE' as const },
    },
    domain: { type: 'jsonb' as const, required: true, default: '[]' },
    perm_read: { type: 'boolean' as const, default: true },
    perm_create: { type: 'boolean' as const, default: true },
    perm_update: { type: 'boolean' as const, default: true },
    perm_delete: { type: 'boolean' as const, default: true },
    global: { type: 'boolean' as const, default: false },
    is_active: { type: 'boolean' as const, default: true },
    sequence: { type: 'integer' as const, default: 10 },
  }
}
