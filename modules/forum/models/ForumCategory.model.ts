import { BaseModel, Model } from '@buildlish/core'

/**
 * ForumCategory — nestable taxonomy inside a community (Getting Started
 * > Installation; Bugs > UI; Announcements). Drives ordering, default
 * post type, badges-awarded-here, and per-category moderation
 * overrides.
 */
@Model({ tableName: 'forum_categories', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class ForumCategory extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    communityId: { type: 'uuid', required: true, reference: { table: 'forum_communities', field: 'id', onDelete: 'CASCADE' } },
    parentCategoryId: { type: 'uuid', reference: { table: 'forum_categories', field: 'id', onDelete: 'SET NULL' } },
    code: { type: 'string', required: true, length: 60 },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    slug: { type: 'string', length: 200 },
    defaultPostKind: {
      type: 'enum', enumName: 'forum_category_default_post_kind_enum',
      enum: ['question', 'discussion', 'announcement', 'show_and_tell', 'tutorial', 'feature_request', 'bug_report', 'changelog', 'job_board', 'general'],
      default: 'question',
    },
    color: { type: 'color' },
    iconName: { type: 'string', length: 80 },
    bannerImageUrl: { type: 'string', length: 1000 },
    isPrivate: { type: 'boolean', default: false },
    requireMinReputationToPost: { type: 'integer' },
    requireMinReputationToView: { type: 'integer' },
    overridesModerationMode: {
      type: 'enum', enumName: 'forum_category_override_moderation_mode_enum',
      enum: ['inherit', 'post_freely', 'first_post_review', 'all_posts_review', 'auto_filter_then_review'],
      default: 'inherit',
    },
    postsCount: { type: 'integer', default: 0 },
    lastActivityAt: { type: 'datetime' },
    sequence: { type: 'integer', default: 10 },
    isFeatured: { type: 'boolean', default: false },
    isArchived: { type: 'boolean', default: false },
  }
  static indexes = [
    { columns: ['communityId', 'code'], unique: true },
    { columns: ['communityId', 'sequence'] },
    { columns: ['parentCategoryId'] },
  ]
}
