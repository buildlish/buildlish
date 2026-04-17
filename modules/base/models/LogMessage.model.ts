import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'log_messages',
  acl: false,
  timestamps: true,
  softDelete: true,
  audit: false,
  multiTenant: true
})
export class LogMessage extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    model: { type: 'string', required: true, length: 100 },
    record_id: { type: 'string', required: true, length: 100 },

    type: {
      type: 'enum',
      enumName: 'log_message_type_enum',
      enum: ['note', 'comment', 'system'],
      default: 'note',
      required: true
    },

    body: { type: 'text', required: true },

    author_id: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    parent_id: { type: 'uuid', reference: { table: 'log_messages', field: 'id', onDelete: 'CASCADE' } },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
  }

  static indexes = [
    { columns: ['model', 'record_id'] },
    { columns: ['author_id'] },
    { columns: ['parent_id'] },
    { columns: ['type'] },
  ]

  static relations = {
    author: { type: 'belongsTo', model: 'User', foreignKey: 'author_id' },
    parent: { type: 'belongsTo', model: 'LogMessage', foreignKey: 'parent_id' },
    replies: { type: 'hasMany', model: 'LogMessage', foreignKey: 'parent_id' },
  }
}
