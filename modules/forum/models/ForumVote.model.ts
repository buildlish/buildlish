import { BaseModel, Model } from '@buildlish/core'

/**
 * ForumVote — one vote on a post or comment. Unique per (voter,
 * target) so the same person can't double-vote; flipping a vote
 * supersedes the previous row. Used to roll up the parent's vote
 * counters and to award/deduct voter & author reputation.
 */
@Model({ tableName: 'forum_votes', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class ForumVote extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    targetKind: {
      type: 'enum', enumName: 'forum_vote_target_kind_enum',
      enum: ['post', 'comment'],
      required: true, default: 'post',
    },
    targetPostId: { type: 'uuid', reference: { table: 'forum_posts', field: 'id', onDelete: 'CASCADE' } },
    targetCommentId: { type: 'uuid', reference: { table: 'forum_comments', field: 'id', onDelete: 'CASCADE' } },
    voterUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },
    voterContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    voterAnonymousFingerprint: { type: 'string', length: 200 },
    voteKind: {
      type: 'enum', enumName: 'forum_vote_kind_enum',
      enum: ['upvote', 'downvote', 'love', 'insightful', 'celebrate', 'thanks', 'me_too', 'flag_offensive', 'flag_spam', 'flag_misleading', 'flag_off_topic', 'flag_duplicate'],
      required: true, default: 'upvote',
    },
    voteValue: { type: 'integer', default: 1 },
    castAt: { type: 'datetime', required: true, default: 'NOW()' },
    ipAddress: { type: 'string', length: 64 },
    userAgent: { type: 'string', length: 500 },
    reputationDelta: { type: 'integer', default: 0 },
  }
  static indexes = [
    { columns: ['targetKind', 'targetPostId', 'voterUserId'], unique: true },
    { columns: ['targetCommentId', 'voterUserId'], unique: true },
    { columns: ['voterUserId', 'castAt'] },
    { columns: ['voteKind', 'castAt'] },
  ]
}
