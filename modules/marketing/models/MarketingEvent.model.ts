import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_events',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false
})
export class MarketingEvent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    campaignId: { type: 'uuid', ref: 'marketing_campaigns', required: true, onDelete: 'CASCADE' },
    recipientId: { type: 'uuid', ref: 'marketing_recipients', required: true, onDelete: 'CASCADE' },
    type: {
      type: 'enum',
      enumName: 'marketing_event_type_enum',
      enum: ['sent', 'delivered', 'opened', 'clicked', 'bounced', 'unsubscribed', 'complained', 'converted'],
      required: true
    },
    linkId: { type: 'uuid', ref: 'marketing_links', onDelete: 'SET NULL' },
    url: { type: 'text' },
    ipAddress: { type: 'string', length: 45 },
    userAgent: { type: 'text' },
    device: { type: 'string', length: 50 },
    browser: { type: 'string', length: 50 },
    os: { type: 'string', length: 50 },
    country: { type: 'string', length: 2 },
    city: { type: 'string', length: 100 },
    conversionValue: { type: 'decimal', precision: 15, scale: 2 },
    metadata: { type: 'jsonb' },
    timestamp: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['campaignId', 'type'] },
    { columns: ['recipientId'] },
    { columns: ['type'] },
    { columns: ['timestamp'] },
  ]
}
