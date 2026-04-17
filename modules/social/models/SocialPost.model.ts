import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'social_posts',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false
})
export class SocialPost extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    title: { type: 'string', length: 300 },
    content: { type: 'text', required: true },
    contentHtml: { type: 'text' },
    mediaUrls: { type: 'jsonb' },
    mediaType: {
      type: 'enum',
      enumName: 'social_post_media_type_enum',
      enum: ['none', 'image', 'video', 'carousel', 'link'],
      default: 'none'
    },
    linkUrl: { type: 'text' },
    linkTitle: { type: 'string', length: 300 },
    linkDescription: { type: 'text' },
    linkImage: { type: 'text' },
    status: {
      type: 'enum',
      enumName: 'social_post_status_enum',
      enum: ['draft', 'scheduled', 'publishing', 'published', 'failed', 'deleted'],
      default: 'draft',
      required: true
    },
    scheduledAt: { type: 'timestamptz' },
    publishedAt: { type: 'timestamptz' },
    accountId: { type: 'uuid', ref: 'social_accounts', onDelete: 'SET NULL' },
    platformPostId: { type: 'string', length: 200 },
    platformUrl: { type: 'url', length: 500 },
    hashtags: { type: 'jsonb' },
    mentions: { type: 'jsonb' },
    likeCount: { type: 'integer', default: 0 },
    commentCount: { type: 'integer', default: 0 },
    shareCount: { type: 'integer', default: 0 },
    reachCount: { type: 'integer', default: 0 },
    impressionCount: { type: 'integer', default: 0 },
    engagementRate: { type: 'decimal', precision: 8, scale: 4, default: 0 },
    clickCount: { type: 'integer', default: 0 },
    saveCount: { type: 'integer', default: 0 },
    parentPostId: { type: 'uuid', ref: 'social_posts', onDelete: 'SET NULL' },
    campaignId: { type: 'uuid', ref: 'marketing_campaigns', onDelete: 'SET NULL' },
    utmSource: { type: 'string', length: 200 },
    utmMedium: { type: 'string', length: 200 },
    utmCampaign: { type: 'string', length: 200 },
    errorMessage: { type: 'text' },
    authorId: { type: 'uuid', ref: 'users', onDelete: 'SET NULL' },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    tags: { type: 'jsonb' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['status'] },
    { columns: ['scheduledAt'] },
    { columns: ['publishedAt'] },
    { columns: ['accountId'] },
    { columns: ['parentPostId'] },
    { columns: ['campaignId'] },
    { columns: ['authorId'] },
    { columns: ['companyId'] },
  ]

  static relations = {
    account: { type: 'belongsTo', model: 'SocialAccount', foreignKey: 'accountId' },
    author: { type: 'belongsTo', model: 'User', foreignKey: 'authorId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    parentPost: { type: 'belongsTo', model: 'SocialPost', foreignKey: 'parentPostId' },
    childPosts: { type: 'hasMany', model: 'SocialPost', foreignKey: 'parentPostId' },
    campaign: { type: 'belongsTo', model: 'MarketingCampaign', foreignKey: 'campaignId' },
    comments: { type: 'hasMany', model: 'SocialComment', foreignKey: 'postId' },
  }

  static workflow = {
    field: 'status',
    transitions: [
      { from: 'draft', to: 'scheduled' },
      { from: 'scheduled', to: 'publishing' },
      { from: 'publishing', to: 'published' },
      { from: 'publishing', to: 'failed' },
      { from: 'failed', to: 'draft' },
    ],
  }

  static actions = {
    schedule: {
      label: 'Schedule',
      method: 'schedule',
      multi: false,
    },
    publish_now: {
      label: 'Publish Now',
      method: 'publish_now',
      confirm: 'Publish this post immediately?',
      multi: false,
    },
    reschedule: {
      label: 'Reschedule',
      method: 'reschedule',
      multi: false,
    },
    duplicate: {
      label: 'Duplicate',
      method: 'duplicate',
      multi: false,
    },
  }

  static async schedule(ids: string[]): Promise<{ message: string }> {
    return { message: 'Post scheduled' }
  }

  static async publish_now(ids: string[]): Promise<{ message: string }> {
    return { message: 'Post publishing started' }
  }

  static async reschedule(ids: string[]): Promise<{ message: string }> {
    return { message: 'Post rescheduled' }
  }

  static async duplicate(ids: string[]): Promise<{ message: string }> {
    return { message: 'Post duplicated' }
  }
}
