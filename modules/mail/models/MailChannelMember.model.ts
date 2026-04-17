import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'mail_channel_members',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
})
export class MailChannelMember extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    channel_id: {
      type: 'uuid',
      required: true,
      reference: { table: 'mail_channels', field: 'id', onDelete: 'CASCADE' },
    },

    user_id: {
      type: 'uuid',
      required: true,
      reference: { table: 'users', field: 'id', onDelete: 'CASCADE' },
    },

    last_seen_at: { type: 'timestamptz' },
    is_pinned: { type: 'boolean', default: false },
  }

  static indexes = [
    { columns: ['channel_id', 'user_id'], unique: true },
    { columns: ['user_id'] },
  ]

  static relations = {
    channel: { type: 'belongsTo', model: 'MailChannel', foreignKey: 'channel_id' },
    user: { type: 'belongsTo', model: 'User', foreignKey: 'user_id' },
  }
}
