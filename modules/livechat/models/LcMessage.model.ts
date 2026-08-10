import { BaseModel, Model } from '@buildlish/core'

/**
 * LcMessage — one message inside a conversation. Sent by the visitor,
 * an agent, the bot, or the system (auto-greeting, hand-off
 * notification, CSAT request). Supports text, files, structured
 * payloads (cards, buttons, carousels) and reactions.
 */
@Model({ tableName: 'lc_messages', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class LcMessage extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    conversationId: { type: 'uuid', required: true, reference: { table: 'lc_conversations', field: 'id', onDelete: 'CASCADE' } },
    channelId: { type: 'uuid', reference: { table: 'lc_channels', field: 'id', onDelete: 'SET NULL' } },
    senderKind: {
      type: 'enum', enumName: 'lc_message_sender_kind_enum',
      enum: ['visitor', 'agent', 'bot', 'system', 'integration'],
      required: true, default: 'visitor',
    },
    senderUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    senderVisitorId: { type: 'uuid', reference: { table: 'lc_visitors', field: 'id', onDelete: 'SET NULL' } },
    senderName: { type: 'string', length: 200 },
    senderAvatarUrl: { type: 'string', length: 1000 },
    messageKind: {
      type: 'enum', enumName: 'lc_message_kind_enum',
      enum: ['text', 'image', 'video', 'audio', 'file', 'sticker', 'gif', 'location', 'contact_card', 'product_card', 'cart_summary', 'order_summary', 'quick_reply', 'button_set', 'carousel', 'list', 'form', 'csat_request', 'csat_response', 'system_event', 'note_internal'],
      required: true, default: 'text',
    },
    body: { type: 'text' },
    structuredPayloadJson: { type: 'jsonb' },
    attachmentUrl: { type: 'string', length: 1000 },
    attachmentName: { type: 'string', length: 300 },
    attachmentMimeType: { type: 'string', length: 200 },
    attachmentSizeBytes: { type: 'integer' },
    sentAt: { type: 'datetime', required: true, default: 'NOW()' },
    deliveredAt: { type: 'datetime' },
    readAt: { type: 'datetime' },
    failedAt: { type: 'datetime' },
    failureReason: { type: 'string', length: 500 },
    deliveryState: {
      type: 'enum', enumName: 'lc_message_delivery_state_enum',
      enum: ['pending', 'sent', 'delivered', 'read', 'failed', 'recalled', 'flagged_spam'],
      default: 'sent',
    },
    isPrivateNote: { type: 'boolean', default: false },
    replyToMessageId: { type: 'uuid', reference: { table: 'lc_messages', field: 'id', onDelete: 'SET NULL' } },
    cannedResponseId: { type: 'uuid', reference: { table: 'helpdesk_canned_responses', field: 'id', onDelete: 'SET NULL' } },
    botFlowStepId: { type: 'uuid', reference: { table: 'lc_bot_flow_steps', field: 'id', onDelete: 'SET NULL' } },
    detectedIntent: { type: 'string', length: 200 },
    detectedSentimentScore: { type: 'decimal', precision: 5, scale: 4 },
    reactionsJson: { type: 'jsonb' },
    providerMessageId: { type: 'string', length: 200 },
    providerThreadId: { type: 'string', length: 200 },
  }
  static indexes = [
    { columns: ['conversationId', 'sentAt'] },
    { columns: ['senderKind', 'sentAt'] },
    { columns: ['deliveryState'] },
    { columns: ['providerMessageId'] },
  ]
}
