import { BaseModel, Model } from '@buildlish/core'

/**
 * LineConnection — 1:1 extension of a `discuss_channels` row where
 * `kind='line'`. Holds LINE Messaging API credentials.
 */
@Model({
  tableName: 'line_connections',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'LINE Messaging API credentials for a Discuss channel.',
    module: 'discuss.line',
    nameField: 'botBasicId',
  },
})
export class LineConnection extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    channelId: {
      type: 'uuid', required: true,
      reference: { table: 'discuss_channels', onDelete: 'CASCADE' },
    },
    /** LINE channel id (the provider's numeric id). */
    lineChannelId: { type: 'string', length: 60, required: true },
    /** Used to verify the X-Line-Signature webhook header. */
    channelSecret: { type: 'string', length: 200, required: true },
    /** Long-lived channel access token — bearer on reply/push calls. */
    channelAccessToken: { type: 'text', required: true },
    botBasicId: { type: 'string', length: 60 },
    botUserId: { type: 'string', length: 60 },
    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['channelId'], unique: true },
    { columns: ['lineChannelId'] },
  ]
}
