import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_links',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false
})
export class MarketingLink extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    campaignId: { type: 'uuid', ref: 'marketing_campaigns', required: true, onDelete: 'CASCADE' },
    originalUrl: { type: 'text', required: true },
    trackingUrl: { type: 'text' },
    shortCode: { type: 'string', length: 20, unique: true },
    label: { type: 'string', length: 200 },
    utmSource: { type: 'string', length: 200 },
    utmMedium: { type: 'string', length: 200 },
    utmCampaign: { type: 'string', length: 200 },
    utmTerm: { type: 'string', length: 200 },
    utmContent: { type: 'string', length: 200 },
    clickCount: { type: 'integer', default: 0 },
    uniqueClicks: { type: 'integer', default: 0 },
  }

  static indexes = [
    { columns: ['campaignId'] },
    { columns: ['shortCode'] },
  ]
}
