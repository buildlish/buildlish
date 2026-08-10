import { BaseModel, Model } from '@buildlish/core'

/**
 * ForumMemberProfile — per-community profile for a user. Carries the
 * community-scoped display name, reputation score, post counters,
 * badges earned, moderation history, and the per-community
 * subscription preferences. The canonical identity stays in `users`
 * and `contacts` — this is the community layer.
 */
@Model({ tableName: 'forum_member_profiles', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class ForumMemberProfile extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    communityId: { type: 'uuid', required: true, reference: { table: 'forum_communities', field: 'id', onDelete: 'CASCADE' } },
    userId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    displayName: { type: 'string', required: true, length: 200 },
    displayHandle: { type: 'string', length: 100, unique: true },
    avatarUrl: { type: 'string', length: 1000 },
    bio: { type: 'text' },
    websiteUrl: { type: 'string', length: 500 },
    twitterHandle: { type: 'string', length: 100 },
    githubHandle: { type: 'string', length: 100 },
    linkedinUrl: { type: 'string', length: 500 },
    locationLabel: { type: 'string', length: 200 },
    role: {
      type: 'enum', enumName: 'forum_member_profile_role_enum',
      enum: ['member', 'trusted_member', 'mvp', 'expert', 'moderator', 'staff', 'admin', 'owner'],
      required: true, default: 'member',
    },
    state: {
      type: 'enum', enumName: 'forum_member_profile_state_enum',
      enum: ['pending_verification', 'active', 'silenced', 'temporarily_suspended', 'permanently_banned', 'left_voluntarily', 'deleted_by_admin'],
      required: true, default: 'active',
    },
    joinedAt: { type: 'datetime', required: true, default: 'NOW()' },
    lastSeenAt: { type: 'datetime' },
    lastPostAt: { type: 'datetime' },
    reputationScore: { type: 'integer', default: 0 },
    reputationScoreLast30d: { type: 'integer', default: 0 },
    postsCount: { type: 'integer', default: 0 },
    answersCount: { type: 'integer', default: 0 },
    acceptedAnswersCount: { type: 'integer', default: 0 },
    helpfulVotesReceived: { type: 'integer', default: 0 },
    flagsReceivedCount: { type: 'integer', default: 0 },
    flagsRaisedCount: { type: 'integer', default: 0 },
    badgesEarnedJson: { type: 'jsonb' },
    badgesCount: { type: 'integer', default: 0 },
    streakDays: { type: 'integer', default: 0 },
    subscriptionPreferencesJson: { type: 'jsonb' },
    emailNotificationsEnabled: { type: 'boolean', default: true },
    pushNotificationsEnabled: { type: 'boolean', default: true },
    digestCadence: {
      type: 'enum', enumName: 'forum_member_profile_digest_cadence_enum',
      enum: ['off', 'daily', 'weekly', 'monthly', 'instant'],
      default: 'weekly',
    },
    suspendedUntil: { type: 'datetime' },
    suspendedReason: { type: 'string', length: 500 },
    moderationStrikes: { type: 'integer', default: 0 },
    onboardingTourCompleted: { type: 'boolean', default: false },
    locale: { type: 'string', length: 10 },
    pronouns: { type: 'string', length: 60 },
    customFields: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['communityId', 'userId'], unique: true },
    { columns: ['displayHandle'], unique: true },
    { columns: ['communityId', 'reputationScore'] },
    { columns: ['communityId', 'role'] },
    { columns: ['state'] },
  ]
}
