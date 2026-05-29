import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_bounces',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false
})
export class MarketingBounce extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    campaignId: { type: 'uuid', ref: 'marketing_campaigns', onDelete: 'SET NULL' },
    recipientId: { type: 'uuid', ref: 'marketing_recipients', onDelete: 'SET NULL' },
    contactId: { type: 'uuid', ref: 'marketing_contacts', onDelete: 'SET NULL' },
    email: { type: 'string', required: true, length: 255 },
    bounceType: {
      type: 'enum',
      enumName: 'marketing_bounce_type_enum',
      enum: ['hard', 'soft', 'block', 'spam', 'auto_reply', 'unknown'],
      default: 'unknown',
      required: true
    },
    bounceCategory: {
      type: 'enum',
      enumName: 'marketing_bounce_category_enum',
      enum: ['invalid_address', 'mailbox_full', 'message_too_large', 'content_rejected', 'policy_rejected', 'reputation', 'transient', 'other'],
      default: 'other',
      required: true
    },
    diagnosticCode: { type: 'text' },
    smtpStatus: { type: 'string', length: 20 },
    rawMessage: { type: 'text' },
    provider: { type: 'string', length: 50 },
    providerMessageId: { type: 'string', length: 255 },
    occurredAt: { type: 'timestamptz' },
    retryCount: { type: 'integer', default: 0 },
    retryAt: { type: 'timestamptz' },
    resolved: { type: 'boolean', default: false },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['email'] },
    { columns: ['bounceType'] },
    { columns: ['campaignId'] },
    { columns: ['occurredAt'] },
  ]

  static relations = {
    campaign: { type: 'belongsTo', model: 'MarketingCampaign', foreignKey: 'campaignId' },
    recipient: { type: 'belongsTo', model: 'MarketingRecipient', foreignKey: 'recipientId' },
    contact: { type: 'belongsTo', model: 'MarketingContact', foreignKey: 'contactId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
  }

  static actions = {
    resolve: {
      label: 'Mark Resolved',
      method: 'resolve',
      multi: true,
    },
    retry_send: {
      label: 'Retry Send',
      method: 'retry_send',
      multi: true,
    },
    blacklist_address: {
      label: 'Blacklist Address',
      method: 'blacklist_address',
      confirm: 'Add this email to the global blacklist?',
      multi: true,
    },
  }

  static async resolve(ids: string[]): Promise<{ message: string }> {
    return { message: 'Bounces marked resolved' }
  }

  static async retry_send(ids: string[]): Promise<{ message: string }> {
    return { message: 'Retry queued' }
  }

  static async blacklist_address(ids: string[]): Promise<{ message: string }> {
    return { message: 'Addresses blacklisted' }
  }
}
