import { BaseModel, Model } from '@buildlish/core'

/**
 * ForumCommunity — top-level space (Customers, Developers, Partners,
 * Internal R&D, Public). Carries access policy, branding, default
 * locale, reputation rules, and the membership gate
 * (open / approval / invite-only / paying-customer-only).
 */
@Model({ tableName: 'forum_communities', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class ForumCommunity extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    tagline: { type: 'string', length: 300 },
    publicSlug: { type: 'string', length: 200, unique: true },
    publicUrl: { type: 'string', length: 1000 },
    communityKind: {
      type: 'enum', enumName: 'forum_community_kind_enum',
      enum: ['public_open', 'public_read_login_to_post', 'customers_only', 'paying_customers_only', 'partners_only', 'internal_employees_only', 'invitation_only', 'beta_testers', 'developer_community'],
      required: true, default: 'public_open',
    },
    state: {
      type: 'enum', enumName: 'forum_community_state_enum',
      enum: ['draft', 'active', 'read_only', 'archived'],
      required: true, default: 'active',
    },
    requireEmailVerification: { type: 'boolean', default: true },
    requireApprovalToPost: { type: 'boolean', default: false },
    requireMinReputationToPost: { type: 'integer' },
    allowAnonymousPosts: { type: 'boolean', default: false },
    allowGuestVotes: { type: 'boolean', default: false },
    moderationMode: {
      type: 'enum', enumName: 'forum_community_moderation_mode_enum',
      enum: ['post_freely', 'first_post_review', 'all_posts_review', 'auto_filter_then_review', 'community_self_moderation', 'ai_assisted'],
      default: 'post_freely',
    },
    defaultLocale: { type: 'string', length: 10, default: 'en' },
    languagesSupportedJson: { type: 'jsonb' },
    bannerImageUrl: { type: 'string', length: 1000 },
    logoUrl: { type: 'string', length: 1000 },
    themeColor: { type: 'color' },
    rulesText: { type: 'text' },
    codeOfConductUrl: { type: 'string', length: 1000 },
    knowledgeBaseLinkUrl: { type: 'string', length: 1000 },
    membersCount: { type: 'integer', default: 0 },
    postsCount: { type: 'integer', default: 0 },
    questionsCount: { type: 'integer', default: 0 },
    questionsAnsweredCount: { type: 'integer', default: 0 },
    activeMembersLast30dCount: { type: 'integer', default: 0 },
    ownerUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    moderatorUserIdsJson: { type: 'jsonb' },
    tags: { type: 'tags' },
    isFeatured: { type: 'boolean', default: false },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['publicSlug'], unique: true },
    { columns: ['communityKind', 'state'] },
  ]
}
