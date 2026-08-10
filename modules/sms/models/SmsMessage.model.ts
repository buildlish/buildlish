import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * SmsMessage — one inbound or outbound message. The atomic unit of
 * everything the gateway does. Stores rendered body, segment count,
 * provider message ID for reconciliation, cost, and the link back to
 * the originating template / trigger / business record.
 */
@Model({ tableName: 'sms_messages', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class SmsMessage extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    conversationId: { type: 'uuid', reference: { table: 'sms_conversations', field: 'id', onDelete: 'CASCADE' } },
    providerId: { type: 'uuid', reference: { table: 'sms_providers', field: 'id', onDelete: 'SET NULL' } },
    ourNumberId: { type: 'uuid', reference: { table: 'sms_numbers', field: 'id', onDelete: 'SET NULL' } },
    templateId: { type: 'uuid', reference: { table: 'sms_templates', field: 'id', onDelete: 'SET NULL' } },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    direction: {
      type: 'enum', enumName: 'sms_message_direction_enum',
      enum: ['outbound', 'inbound'],
      required: true, default: 'outbound',
    },
    channelKind: {
      type: 'enum', enumName: 'sms_message_channel_kind_enum',
      enum: ['sms', 'mms', 'whatsapp', 'rcs', 'voice_call'],
      required: true, default: 'sms',
    },
    fromNumber: { type: 'string', required: true, length: 60 },
    toNumber: { type: 'string', required: true, length: 60 },
    body: { type: 'text' },
    mediaUrlsJson: { type: 'jsonb' },
    structuredPayloadJson: { type: 'jsonb' },
    segmentCount: { type: 'integer', default: 1 },
    charCount: { type: 'integer' },
    encoding: {
      type: 'enum', enumName: 'sms_message_encoding_enum',
      enum: ['gsm7', 'ucs2', 'binary', 'text_utf8'],
      default: 'gsm7',
    },
    submittedAt: { type: 'datetime' },
    sentAt: { type: 'datetime' },
    deliveredAt: { type: 'datetime' },
    readAt: { type: 'datetime' },
    failedAt: { type: 'datetime' },
    state: {
      type: 'enum', enumName: 'sms_message_state_enum',
      enum: ['queued', 'submitted_to_provider', 'sent', 'delivered', 'read', 'failed', 'rejected_by_carrier', 'blocked_opt_out', 'expired_no_dlr', 'partial_delivery', 'spam_marked', 'recalled'],
      required: true, default: 'queued',
    },
    failureCode: { type: 'string', length: 60 },
    failureReason: { type: 'string', length: 500 },
    providerMessageId: { type: 'string', length: 200 },
    providerThreadId: { type: 'string', length: 200 },
    estimatedCostUsd: { type: 'decimal', precision: 10, scale: 6 },
    actualCostUsd: { type: 'decimal', precision: 10, scale: 6 },
    currencyCode: { type: 'string', length: 3, default: 'USD' },
    triggerKind: {
      type: 'enum', enumName: 'sms_message_trigger_kind_enum',
      enum: ['manual_send', 'workflow_step', 'campaign_blast', 'transactional_event', 'two_factor_auth', 'verification', 'collections_dunning', 'booking_reminder', 'appointment_reminder', 'invoice_due', 'order_status', 'survey_invitation', 'livechat_message', 'helpdesk_reply', 'membership_renewal', 'rental_reminder', 'inbound_received', 'auto_reply', 'other'],
      default: 'manual_send',
    },
    triggeredByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    relatedRecordType: { type: 'string', length: 100 },
    relatedRecordId: { type: 'uuid' },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    orderId: { type: 'uuid', reference: { table: 'commerce_orders', field: 'id', onDelete: 'SET NULL' } },
    bookingId: { type: 'uuid', reference: { table: 'bookings_bookings', field: 'id', onDelete: 'SET NULL' } },
    helpdeskTicketId: { type: 'uuid', reference: { table: 'helpdesk_tickets', field: 'id', onDelete: 'SET NULL' } },
    livechatMessageId: { type: 'uuid', reference: { table: 'lc_messages', field: 'id', onDelete: 'SET NULL' } },
    membershipId: { type: 'uuid', reference: { table: 'mem_memberships', field: 'id', onDelete: 'SET NULL' } },
    collectionsCaseId: { type: 'uuid', reference: { table: 'col_cases', field: 'id', onDelete: 'SET NULL' } },
    inboundDetectedIntent: { type: 'string', length: 200 },
    inboundIsAutoReplyTrigger: { type: 'boolean', default: false },
    consentRecordedAt: { type: 'datetime' },
    locale: { type: 'string', length: 10 },
    customFields: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['conversationId', 'sentAt'] },
    { columns: ['providerMessageId'] },
    { columns: ['state', 'sentAt'] },
    { columns: ['direction', 'sentAt'] },
    { columns: ['toNumber'] },
    { columns: ['fromNumber'] },
    { columns: ['triggerKind', 'sentAt'] },
    { columns: ['relatedRecordType', 'relatedRecordId'] },
  ]

  static async actionResend(ids: string[]) {
    for (const id of ids) eventBus.emit('sms:message_resend_requested', { id })
    return { effect: 'reload' as const, message: `${ids.length} message(s) re-queued`, type: 'info' as const }
  }
}
