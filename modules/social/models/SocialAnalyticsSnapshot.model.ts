import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'social_analytics_snapshots',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false
})
export class SocialAnalyticsSnapshot extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    accountId: { type: 'uuid', ref: 'social_accounts', onDelete: 'CASCADE', required: true },
    date: { type: 'date', required: true },
    followerCount: { type: 'integer', default: 0 },
    followerGrowth: { type: 'integer', default: 0 },
    followingCount: { type: 'integer', default: 0 },
    postCount: { type: 'integer', default: 0 },
    impressions: { type: 'integer', default: 0 },
    reach: { type: 'integer', default: 0 },
    engagements: { type: 'integer', default: 0 },
    likes: { type: 'integer', default: 0 },
    comments: { type: 'integer', default: 0 },
    shares: { type: 'integer', default: 0 },
    clicks: { type: 'integer', default: 0 },
    profileViews: { type: 'integer', default: 0 },
    engagementRate: { type: 'decimal', precision: 8, scale: 4, default: 0 },
    storyViews: { type: 'integer', default: 0 },
    reelViews: { type: 'integer', default: 0 },
    demographics: { type: 'jsonb' },
    rawData: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['accountId', 'date'], unique: true },
    { columns: ['date'] },
    { columns: ['accountId'] },
  ]

  static relations = {
    account: { type: 'belongsTo', model: 'SocialAccount', foreignKey: 'accountId' },
  }
}
