import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'social_comments',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false
})
export class SocialComment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    accountId: { type: 'uuid', ref: 'social_accounts', onDelete: 'CASCADE', required: true },
    postId: { type: 'uuid', ref: 'social_posts', onDelete: 'SET NULL' },
    platformCommentId: { type: 'string', length: 200 },
    platformUserId: { type: 'string', length: 200 },
    platformUsername: { type: 'string', length: 200 },
    platformUserImage: { type: 'text' },
    type: {
      type: 'enum',
      enumName: 'social_comment_type_enum',
      enum: ['comment', 'reply', 'message', 'mention', 'review'],
      required: true
    },
    content: { type: 'text', required: true },
    mediaUrl: { type: 'text' },
    parentCommentId: { type: 'uuid', ref: 'social_comments', onDelete: 'SET NULL' },
    status: {
      type: 'enum',
      enumName: 'social_comment_status_enum',
      enum: ['new', 'read', 'replied', 'archived', 'hidden', 'deleted'],
      default: 'new'
    },
    sentiment: {
      type: 'enum',
      enumName: 'social_comment_sentiment_enum',
      enum: ['positive', 'neutral', 'negative', 'unknown'],
      default: 'unknown'
    },
    priority: {
      type: 'enum',
      enumName: 'social_comment_priority_enum',
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal'
    },
    assignedToId: { type: 'uuid', ref: 'users', onDelete: 'SET NULL' },
    replyContent: { type: 'text' },
    repliedAt: { type: 'timestamptz' },
    repliedById: { type: 'uuid', ref: 'users', onDelete: 'SET NULL' },
    likeCount: { type: 'integer', default: 0 },
    platformCreatedAt: { type: 'timestamptz' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['accountId'] },
    { columns: ['postId'] },
    { columns: ['status'] },
    { columns: ['type'] },
    { columns: ['assignedToId'] },
    { columns: ['sentiment'] },
    { columns: ['platformCreatedAt'] },
    { columns: ['parentCommentId'] },
  ]

  static relations = {
    account: { type: 'belongsTo', model: 'SocialAccount', foreignKey: 'accountId' },
    post: { type: 'belongsTo', model: 'SocialPost', foreignKey: 'postId' },
    assignedTo: { type: 'belongsTo', model: 'User', foreignKey: 'assignedToId' },
    repliedBy: { type: 'belongsTo', model: 'User', foreignKey: 'repliedById' },
    parent: { type: 'belongsTo', model: 'SocialComment', foreignKey: 'parentCommentId' },
    replies: { type: 'hasMany', model: 'SocialComment', foreignKey: 'parentCommentId' },
  }

  static actions = {
    mark_read: {
      label: 'Mark Read',
      method: 'mark_read',
      multi: true,
    },
    reply: {
      label: 'Reply',
      method: 'reply',
      multi: false,
    },
    assign: {
      label: 'Assign',
      method: 'assign',
      multi: true,
    },
    archive: {
      label: 'Archive',
      method: 'archive',
      multi: true,
    },
  }

  static async mark_read(ids: string[]): Promise<{ message: string }> {
    return { message: 'Comments marked as read' }
  }

  static async reply(ids: string[]): Promise<{ message: string }> {
    return { message: 'Reply sent' }
  }

  static async assign(ids: string[]): Promise<{ message: string }> {
    return { message: 'Comments assigned' }
  }

  static async archive(ids: string[]): Promise<{ message: string }> {
    return { message: 'Comments archived' }
  }
}
