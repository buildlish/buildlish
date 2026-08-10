import { BaseModel, Model } from '@buildlish/core'

/**
 * SmsConversation — threaded view of all messages exchanged with one
 * remote number (per our number). Aggregates inbound + outbound and is
 * the surface livechat / helpdesk hangs off when SMS / WhatsApp / RCS
 * is the chosen channel.
 */
@Model({ tableName: 'sms_conversations', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class SmsConversation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    ourNumberId: { type: 'uuid', required: true, reference: { table: 'sms_numbers', field: 'id', onDelete: 'RESTRICT' } },
    remotePhoneNumber: { type: 'string', required: true, length: 60 },
    remoteDisplayName: { type: 'string', length: 200 },
    channelKind: {
      type: 'enum', enumName: 'sms_conversation_channel_kind_enum',
      enum: ['sms', 'mms', 'whatsapp', 'rcs', 'voice'],
      required: true, default: 'sms',
    },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    livechatConversationId: { type: 'uuid', reference: { table: 'lc_conversations', field: 'id', onDelete: 'SET NULL' } },
    helpdeskTicketId: { type: 'uuid', reference: { table: 'helpdesk_tickets', field: 'id', onDelete: 'SET NULL' } },
    state: {
      type: 'enum', enumName: 'sms_conversation_state_enum',
      enum: ['open', 'awaiting_their_reply', 'awaiting_our_reply', 'snoozed', 'closed', 'spam', 'blocked'],
      required: true, default: 'open',
    },
    firstMessageAt: { type: 'datetime' },
    lastMessageAt: { type: 'datetime' },
    lastInboundAt: { type: 'datetime' },
    lastOutboundAt: { type: 'datetime' },
    messagesCount: { type: 'integer', default: 0 },
    inboundMessagesCount: { type: 'integer', default: 0 },
    outboundMessagesCount: { type: 'integer', default: 0 },
    unreadCount: { type: 'integer', default: 0 },
    assignedUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    optOutState: {
      type: 'enum', enumName: 'sms_conversation_opt_out_state_enum',
      enum: ['none', 'opted_out_globally', 'opted_out_marketing_only', 're_opted_in'],
      default: 'none',
    },
    waSessionExpiresAt: { type: 'datetime' },
    locale: { type: 'string', length: 10 },
    tags: { type: 'tags' },
    customFields: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['ourNumberId', 'remotePhoneNumber'], unique: true },
    { columns: ['contactId', 'state'] },
    { columns: ['state', 'lastMessageAt'] },
    { columns: ['assignedUserId'] },
  ]
}
