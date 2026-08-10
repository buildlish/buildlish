import { BaseModel, Model } from '@buildlish/core'

/**
 * ForumBadge — gamification achievement awarded to community members
 * for hitting milestones (10 upvoted answers, first accepted answer,
 * 365-day streak, helping a newbie). The catalog row defines the
 * criteria; assignments live on `forum_member_profiles.badgesEarnedJson`.
 */
@Model({ tableName: 'forum_badges', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class ForumBadge extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    communityId: { type: 'uuid', reference: { table: 'forum_communities', field: 'id', onDelete: 'CASCADE' } },
    tier: {
      type: 'enum', enumName: 'forum_badge_tier_enum',
      enum: ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'legendary'],
      required: true, default: 'bronze',
    },
    badgeKind: {
      type: 'enum', enumName: 'forum_badge_kind_enum',
      enum: ['participation', 'reputation_milestone', 'first_post', 'first_answer', 'first_accepted_answer', 'streak', 'curator', 'helper', 'expert_topic', 'event_attendee', 'beta_tester', 'top_contributor_period', 'evangelist', 'translator', 'moderator', 'staff', 'manual_award'],
      required: true, default: 'participation',
    },
    triggerExpression: { type: 'text' },
    minPostsRequired: { type: 'integer' },
    minAnswersRequired: { type: 'integer' },
    minAcceptedAnswersRequired: { type: 'integer' },
    minReputationRequired: { type: 'integer' },
    minDaysActiveRequired: { type: 'integer' },
    specificTagRequired: { type: 'string', length: 100 },
    isOneTimeOnly: { type: 'boolean', default: true },
    isAwardedAutomatically: { type: 'boolean', default: true },
    iconName: { type: 'string', length: 80 },
    imageUrl: { type: 'string', length: 1000 },
    color: { type: 'color' },
    reputationReward: { type: 'integer', default: 0 },
    timesAwarded: { type: 'integer', default: 0 },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['communityId', 'badgeKind', 'tier'] },
    { columns: ['isActive', 'isAwardedAutomatically'] },
  ]
}
