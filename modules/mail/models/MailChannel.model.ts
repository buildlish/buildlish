import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'mail_channels',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class MailChannel extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    type: {
      type: 'enum',
      enumName: 'mail_channel_type_enum',
      enum: ['channel', 'direct', 'group'],
      default: 'channel',
      required: true,
    },

    is_active: { type: 'boolean', default: true },

    created_by: {
      type: 'uuid',
      reference: { table: 'users', field: 'id', onDelete: 'SET NULL' },
    },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['type'] },
    { columns: ['is_active'] },
    { columns: ['created_by'] },
  ]

  static relations = {
    creator: { type: 'belongsTo', model: 'User', foreignKey: 'created_by' },
    members: { type: 'hasMany', model: 'MailChannelMember', foreignKey: 'channel_id' },
    messages: { type: 'hasMany', model: 'MailMessage', foreignKey: 'channel_id' },
  }
}
