import { BaseModel, Model } from '@buildlish/core'

/**
 * ForumModerationAction — append-only log of every moderation event:
 * a flag raised, a hide/restore, a suspension, a merge, a tag edit, a
 * lock, a ban. Drives the moderation queue + transparency report.
 */
@Model({ tableName: 'forum_moderation_actions', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class ForumModerationAction extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    communityId: { type: 'uuid', required: true, reference: { table: 'forum_communities', field: 'id', onDelete: 'CASCADE' } },
    actionKind: {
      type: 'enum', enumName: 'forum_moderation_action_kind_enum',
      enum: ['flag_raised', 'flag_dismissed', 'flag_upheld', 'post_hidden', 'post_restored', 'post_removed', 'post_locked', 'post_unlocked', 'post_merged', 'post_moved_category', 'post_pinned', 'post_unpinned', 'post_tagged', 'post_untagged', 'comment_hidden', 'comment_restored', 'comment_removed', 'comment_marked_spam', 'member_silenced', 'member_suspended', 'member_banned', 'member_unbanned', 'member_role_changed', 'badge_awarded_manual', 'badge_revoked', 'reputation_adjusted', 'profile_edited_by_mod', 'system_auto_filter'],
      required: true, default: 'flag_raised',
    },
    targetKind: {
      type: 'enum', enumName: 'forum_moderation_action_target_kind_enum',
      enum: ['post', 'comment', 'member', 'category', 'community', 'system'],
      required: true, default: 'post',
    },
    targetPostId: { type: 'uuid', reference: { table: 'forum_posts', field: 'id', onDelete: 'CASCADE' } },
    targetCommentId: { type: 'uuid', reference: { table: 'forum_comments', field: 'id', onDelete: 'CASCADE' } },
    targetMemberProfileId: { type: 'uuid', reference: { table: 'forum_member_profiles', field: 'id', onDelete: 'CASCADE' } },
    targetCategoryId: { type: 'uuid', reference: { table: 'forum_categories', field: 'id', onDelete: 'CASCADE' } },
    raisedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    raisedByMemberProfileId: { type: 'uuid', reference: { table: 'forum_member_profiles', field: 'id', onDelete: 'SET NULL' } },
    performedByModeratorUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    occurredAt: { type: 'datetime', required: true, default: 'NOW()' },
    reasonKind: {
      type: 'enum', enumName: 'forum_moderation_action_reason_kind_enum',
      enum: ['spam', 'offensive_language', 'harassment', 'hate_speech', 'misinformation', 'off_topic', 'duplicate_post', 'low_quality', 'self_promotion', 'illegal_content', 'csam', 'privacy_violation', 'doxxing', 'impersonation', 'broken_rules_specific', 'auto_detected', 'community_quality', 'other'],
    },
    reasonDetail: { type: 'string', length: 500 },
    visibleToCommunity: { type: 'boolean', default: false },
    publicJustificationText: { type: 'text' },
    durationDaysIfSuspension: { type: 'integer' },
    appealable: { type: 'boolean', default: true },
    appealedAt: { type: 'datetime' },
    appealOutcome: {
      type: 'enum', enumName: 'forum_moderation_action_appeal_outcome_enum',
      enum: ['pending', 'denied', 'upheld', 'reduced', 'reversed', 'expired'],
    },
    revertOfActionId: { type: 'uuid', reference: { table: 'forum_moderation_actions', field: 'id', onDelete: 'SET NULL' } },
  }
  static indexes = [
    { columns: ['communityId', 'occurredAt'] },
    { columns: ['actionKind', 'occurredAt'] },
    { columns: ['targetPostId'] },
    { columns: ['targetCommentId'] },
    { columns: ['targetMemberProfileId'] },
    { columns: ['performedByModeratorUserId', 'occurredAt'] },
  ]
}
