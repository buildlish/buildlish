import { BaseModel, Model } from '@buildlish/core'

/**
 * LcChannel — a chat surface the team can be reached on: the in-app
 * web widget, a WhatsApp number, a Messenger page, an Instagram
 * account, an SMS short-code. Owns branding, business hours, default
 * bot flow, and the off-hours behaviour.
 */
@Model({ tableName: 'lc_channels', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class LcChannel extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    channelKind: {
      type: 'enum', enumName: 'lc_channel_kind_enum',
      enum: ['web_widget', 'whatsapp', 'messenger', 'instagram_dm', 'sms', 'apple_business_chat', 'google_business_messages', 'telegram', 'line', 'wechat', 'viber', 'email_inbox', 'api'],
      required: true, default: 'web_widget',
    },
    state: {
      type: 'enum', enumName: 'lc_channel_state_enum',
      enum: ['draft', 'active', 'paused', 'archived'],
      required: true, default: 'draft',
    },
    websiteDomains: { type: 'jsonb' },
    widgetPosition: {
      type: 'enum', enumName: 'lc_channel_widget_position_enum',
      enum: ['bottom_right', 'bottom_left', 'top_right', 'top_left', 'centre'],
      default: 'bottom_right',
    },
    widgetColor: { type: 'color' },
    welcomeMessage: { type: 'text' },
    awayMessage: { type: 'text' },
    offHoursMessage: { type: 'text' },
    requireEmailBeforeChat: { type: 'boolean', default: false },
    requireNameBeforeChat: { type: 'boolean', default: false },
    enableFileUpload: { type: 'boolean', default: true },
    enableEmojiPicker: { type: 'boolean', default: true },
    enableTypingIndicator: { type: 'boolean', default: true },
    enableReadReceipts: { type: 'boolean', default: true },
    enableVisitorRating: { type: 'boolean', default: true },
    enableTranscriptDownload: { type: 'boolean', default: true },
    businessHoursJson: { type: 'jsonb' },
    timezone: { type: 'string', length: 60 },
    defaultLocale: { type: 'string', length: 10, default: 'en' },
    languagesSupported: { type: 'jsonb' },
    defaultBotFlowId: { type: 'uuid', reference: { table: 'lc_bot_flows', field: 'id', onDelete: 'SET NULL' } },
    routingMode: {
      type: 'enum', enumName: 'lc_channel_routing_mode_enum',
      enum: ['round_robin', 'least_loaded', 'most_skilled', 'sticky_owner', 'manual_queue', 'bot_first', 'ai_first'],
      default: 'round_robin',
    },
    helpdeskQueueId: { type: 'uuid', reference: { table: 'helpdesk_queues', field: 'id', onDelete: 'SET NULL' } },
    providerCredentialsJson: { type: 'jsonb' },
    providerPhoneNumber: { type: 'string', length: 50 },
    providerPageId: { type: 'string', length: 200 },
    providerAccountId: { type: 'string', length: 200 },
    webhookSecret: { type: 'string', length: 200 },
    webhookCallbackUrl: { type: 'string', length: 1000 },
    activeConversationsCount: { type: 'integer', default: 0 },
    waitingConversationsCount: { type: 'integer', default: 0 },
    averageFirstResponseSeconds: { type: 'integer' },
    averageResolutionMinutes: { type: 'integer' },
    csatScoreLast30d: { type: 'decimal', precision: 5, scale: 2 },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['channelKind', 'state'] },
  ]
}
