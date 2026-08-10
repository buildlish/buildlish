import { BaseModel, Model } from '@buildlish/core'

/**
 * SmsTemplate — reusable message body with `{{var}}` placeholders.
 * Versioned for WhatsApp template approval workflow; carries the
 * approval state, category, and the locale variants.
 */
@Model({ tableName: 'sms_templates', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class SmsTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    channelKind: {
      type: 'enum', enumName: 'sms_template_channel_kind_enum',
      enum: ['sms', 'mms', 'whatsapp', 'rcs', 'voice_tts'],
      required: true, default: 'sms',
    },
    purpose: {
      type: 'enum', enumName: 'sms_template_purpose_enum',
      enum: ['transactional_order_confirmation', 'transactional_shipping_update', 'transactional_appointment_reminder', 'transactional_booking_confirmation', 'transactional_payment_receipt', 'two_factor_auth_code', 'verification_code', 'password_reset', 'account_alert', 'invoice_due_reminder', 'collections_dunning', 'marketing_promo', 'marketing_newsletter', 'survey_invitation', 'feedback_request', 'meeting_invite', 'utility_status', 'system_alert', 'other'],
      required: true, default: 'transactional_order_confirmation',
    },
    locale: { type: 'string', length: 10, default: 'en' },
    body: { type: 'text', required: true },
    bodyVariablesJson: { type: 'jsonb' },
    headerJson: { type: 'jsonb' },
    footerText: { type: 'string', length: 200 },
    quickRepliesJson: { type: 'jsonb' },
    mediaUrl: { type: 'string', length: 1000 },
    mediaMimeType: { type: 'string', length: 200 },
    whatsappCategory: {
      type: 'enum', enumName: 'sms_template_whatsapp_category_enum',
      enum: ['authentication', 'marketing', 'utility'],
    },
    whatsappTemplateName: { type: 'string', length: 200 },
    whatsappApprovalState: {
      type: 'enum', enumName: 'sms_template_whatsapp_approval_state_enum',
      enum: ['draft', 'submitted', 'in_review', 'approved', 'rejected', 'paused', 'deleted'],
    },
    whatsappRejectionReason: { type: 'string', length: 500 },
    version: { type: 'integer', default: 1 },
    state: {
      type: 'enum', enumName: 'sms_template_state_enum',
      enum: ['draft', 'active', 'paused', 'archived'],
      required: true, default: 'draft',
    },
    estimatedSegmentCount: { type: 'integer' },
    estimatedCharCount: { type: 'integer' },
    timesUsed: { type: 'integer', default: 0 },
    deliveryRatePct: { type: 'decimal', precision: 5, scale: 2 },
    clickThroughRatePct: { type: 'decimal', precision: 5, scale: 2 },
    optOutRatePct: { type: 'decimal', precision: 5, scale: 2 },
    tags: { type: 'tags' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['channelKind', 'state'] },
    { columns: ['purpose', 'locale'] },
  ]
}
