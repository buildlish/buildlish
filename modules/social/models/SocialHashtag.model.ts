import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'social_hashtags',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false
})
export class SocialHashtag extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    hashtag: { type: 'string', required: true, length: 200 },
    platform: {
      type: 'enum',
      enumName: 'social_hashtag_platform_enum',
      enum: ['twitter', 'linkedin', 'facebook', 'instagram', 'tiktok', 'all'],
      required: true
    },
    tracked: { type: 'boolean', default: true },
    postCount: { type: 'integer', default: 0 },
    avgEngagement: { type: 'decimal', precision: 12, scale: 4, default: 0 },
    trendScore: { type: 'decimal', precision: 8, scale: 4, default: 0 },
    lastCheckedAt: { type: 'timestamptz' },
    history: { type: 'jsonb' },
    category: { type: 'string', length: 200 },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['hashtag', 'platform'], unique: true },
    { columns: ['tracked'] },
    { columns: ['trendScore'] },
    { columns: ['companyId'] },
  ]

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
  }
}
