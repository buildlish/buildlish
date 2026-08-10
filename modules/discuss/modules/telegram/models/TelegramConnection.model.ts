import { BaseModel, Model } from '@buildlish/core'

/**
 * TelegramConnection — 1:1 extension of a `discuss_channels` row
 * where `kind='telegram'`. Holds the Bot API credentials; same
 * inheritance pattern as every other channel connection model.
 */
@Model({
  tableName: 'telegram_connections',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'Telegram bot credentials for a Discuss channel.',
    module: 'discuss.telegram',
    nameField: 'botUsername',
  },
})
export class TelegramConnection extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    channelId: {
      type: 'uuid', required: true,
      reference: { table: 'discuss_channels', onDelete: 'CASCADE' },
    },
    /** Bot token from @BotFather — the bearer in every Bot API call. */
    botToken: { type: 'text', required: true },
    botUsername: { type: 'string', length: 120 },
    botId: { type: 'string', length: 40 },
    /** Secret token echoed by Telegram in
     *  `X-Telegram-Bot-Api-Secret-Token` so we can verify webhooks. */
    secretToken: { type: 'string', length: 200 },
    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['channelId'], unique: true },
    { columns: ['botId'] },
  ]
}
