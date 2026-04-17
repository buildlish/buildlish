import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'notifications',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
})
export class Notification extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    user_id: {
      type: 'uuid',
      required: true,
      reference: { table: 'users', field: 'id', onDelete: 'CASCADE' },
    },

    title: { type: 'string', required: true, length: 255 },
    body: { type: 'text' },

    type: {
      type: 'enum',
      enumName: 'notification_type_enum',
      enum: ['info', 'success', 'warning', 'error', 'system'],
      default: 'info',
      required: true,
    },

    model: { type: 'string', length: 100 },
    record_id: { type: 'string', length: 100 },

    is_read: { type: 'boolean', default: false },
    read_at: { type: 'timestamptz' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['user_id'] },
    { columns: ['is_read'] },
    { columns: ['type'] },
    { columns: ['user_id', 'is_read'] },
    { columns: ['model', 'record_id'] },
  ]

  static relations = {
    user: { type: 'belongsTo', model: 'User', foreignKey: 'user_id' },
  }
}
