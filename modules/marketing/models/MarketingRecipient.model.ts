import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_recipients',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false
})
export class MarketingRecipient extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    campaignId: { type: 'uuid', ref: 'marketing_campaigns', required: true, onDelete: 'CASCADE' },
    contactModel: { type: 'string', length: 100, default: 'users' },
    contactId: { type: 'uuid' },
    email: { type: 'string', length: 255 },
    phone: { type: 'string', length: 50 },
    name: { type: 'string', length: 200 },
    variant: { type: 'string', length: 50 },
    status: {
      type: 'enum',
      enumName: 'marketing_recipient_status_enum',
      enum: ['pending', 'queued', 'sent', 'delivered', 'opened', 'clicked', 'bounced', 'unsubscribed', 'complained', 'failed'],
      default: 'pending',
      required: true
    },
    sentAt: { type: 'timestamptz' },
    deliveredAt: { type: 'timestamptz' },
    openedAt: { type: 'timestamptz' },
    clickedAt: { type: 'timestamptz' },
    bouncedAt: { type: 'timestamptz' },
    unsubscribedAt: { type: 'timestamptz' },
    openCount: { type: 'integer', default: 0 },
    clickCount: { type: 'integer', default: 0 },
    errorMessage: { type: 'text' },
    bounceType: {
      type: 'enum',
      enumName: 'marketing_recipient_bounce_type_enum',
      enum: ['hard', 'soft', 'none'],
      default: 'none'
    },
    externalId: { type: 'string', length: 255 },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['campaignId', 'contactId'] },
    { columns: ['campaignId', 'status'] },
    { columns: ['email'] },
    { columns: ['status'] },
  ]

  static relations = {
    campaign: { type: 'belongsTo', model: 'MarketingCampaign', foreignKey: 'campaignId' },
  }
}
