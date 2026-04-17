import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_campaign_audiences',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false
})
export class MarketingCampaignAudience extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    campaignId: { type: 'uuid', ref: 'marketing_campaigns', required: true, onDelete: 'CASCADE' },
    audienceId: { type: 'uuid', ref: 'marketing_audiences', required: true, onDelete: 'CASCADE' },
    excluded: { type: 'boolean', default: false },
  }

  static indexes = [
    { columns: ['campaignId', 'audienceId'], unique: true },
  ]

  static relations = {
    campaign: { type: 'belongsTo', model: 'MarketingCampaign', foreignKey: 'campaignId' },
    audience: { type: 'belongsTo', model: 'MarketingAudience', foreignKey: 'audienceId' },
  }
}
