import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'social_ad_campaigns',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false
})
export class SocialAdCampaign extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true, length: 200 },
    accountId: { type: 'uuid', ref: 'social_accounts', onDelete: 'CASCADE', required: true },
    platform: {
      type: 'enum',
      enumName: 'social_ad_campaign_platform_enum',
      enum: ['facebook', 'instagram', 'twitter', 'linkedin', 'tiktok', 'google'],
      required: true
    },
    platformCampaignId: { type: 'string', length: 200 },
    platformAdSetId: { type: 'string', length: 200 },
    objective: {
      type: 'enum',
      enumName: 'social_ad_campaign_objective_enum',
      enum: ['awareness', 'traffic', 'engagement', 'leads', 'conversions', 'sales', 'app_installs', 'video_views'],
      required: true
    },
    budgetType: {
      type: 'enum',
      enumName: 'social_ad_campaign_budget_type_enum',
      enum: ['daily', 'lifetime'],
      default: 'daily'
    },
    budgetAmount: { type: 'decimal', precision: 15, scale: 2, required: true },
    currencyCode: { type: 'string', length: 3, default: 'USD' },
    totalSpent: { type: 'decimal', precision: 15, scale: 2, default: 0 },
    startDate: { type: 'date', required: true },
    endDate: { type: 'date' },
    targeting: { type: 'jsonb' },
    status: {
      type: 'enum',
      enumName: 'social_ad_campaign_status_enum',
      enum: ['draft', 'pending_review', 'active', 'paused', 'completed', 'rejected', 'error'],
      default: 'draft',
      required: true
    },
    impressions: { type: 'integer', default: 0 },
    clicks: { type: 'integer', default: 0 },
    conversions: { type: 'integer', default: 0 },
    reach: { type: 'integer', default: 0 },
    cpc: { type: 'decimal', precision: 10, scale: 4, default: 0 },
    cpm: { type: 'decimal', precision: 10, scale: 4, default: 0 },
    ctr: { type: 'decimal', precision: 8, scale: 4, default: 0 },
    roas: { type: 'decimal', precision: 10, scale: 4, default: 0 },
    conversionValue: { type: 'decimal', precision: 15, scale: 2, default: 0 },
    marketingCampaignId: { type: 'uuid', ref: 'marketing_campaigns', onDelete: 'SET NULL' },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    lastSyncAt: { type: 'timestamptz' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['accountId'] },
    { columns: ['platform'] },
    { columns: ['status'] },
    { columns: ['startDate', 'endDate'] },
    { columns: ['marketingCampaignId'] },
    { columns: ['companyId'] },
  ]

  static relations = {
    account: { type: 'belongsTo', model: 'SocialAccount', foreignKey: 'accountId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    marketingCampaign: { type: 'belongsTo', model: 'MarketingCampaign', foreignKey: 'marketingCampaignId' },
  }

  static workflow = {
    field: 'status',
    transitions: [
      { from: 'draft', to: 'pending_review' },
      { from: 'pending_review', to: 'active' },
      { from: 'active', to: 'paused' },
      { from: 'paused', to: 'active' },
      { from: 'active', to: 'completed' },
      { from: 'paused', to: 'completed' },
      { from: 'rejected', to: 'draft' },
    ],
  }

  static actions = {
    submit: {
      label: 'Submit',
      method: 'submit',
      multi: false,
    },
    pause: {
      label: 'Pause',
      method: 'pause',
      multi: false,
    },
    resume: {
      label: 'Resume',
      method: 'resume',
      multi: false,
    },
    sync_stats: {
      label: 'Sync Stats',
      method: 'sync_stats',
      multi: false,
    },
  }

  static async submit(ids: string[]): Promise<{ message: string }> {
    return { message: 'Ad campaign submitted for review' }
  }

  static async pause(ids: string[]): Promise<{ message: string }> {
    return { message: 'Ad campaign paused' }
  }

  static async resume(ids: string[]): Promise<{ message: string }> {
    return { message: 'Ad campaign resumed' }
  }

  static async sync_stats(ids: string[]): Promise<{ message: string }> {
    return { message: 'Ad campaign stats synced' }
  }
}
