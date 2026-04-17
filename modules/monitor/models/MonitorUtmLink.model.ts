import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'monitor_utm_links',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false
})
export class MonitorUtmLink extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true },
    destinationUrl: { type: 'url', required: true },
    shortCode: { type: 'string', length: 20, unique: true },
    shortUrl: { type: 'url' },
    utmSource: { type: 'string', required: true },
    utmMedium: { type: 'string', required: true },
    utmCampaign: { type: 'string', required: true },
    utmTerm: { type: 'string' },
    utmContent: { type: 'string' },
    fullUrl: { type: 'text' },
    totalClicks: { type: 'integer', default: 0 },
    uniqueClicks: { type: 'integer', default: 0 },
    lastClickedAt: { type: 'timestamptz' },
    campaignId: { type: 'uuid', ref: 'marketing_campaigns', onDelete: 'SET NULL' },
    companyId: { type: 'uuid', ref: 'companies' },
    createdBy: { type: 'uuid', ref: 'users' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['shortCode'] },
    { columns: ['utmCampaign'] },
    { columns: ['campaignId'] },
    { columns: ['companyId'] },
  ]

  static relations = {
    campaign: { type: 'belongsTo', model: 'MarketingCampaign', foreignKey: 'campaignId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
  }
}
