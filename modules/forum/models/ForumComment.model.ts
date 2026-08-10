import { BaseModel, Model } from '@buildlish/core'

/**
 * ForumComment — answer or reply. Threaded via `parentCommentId`. On
 * question posts an answer can be marked "accepted" (lives on the
 * post's `acceptedAnswerCommentId`). Carries its own vote counts and
 * moderation state.
 */
@Model({ tableName: 'forum_comments', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class ForumComment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    postId: { type: 'uuid', required: true, reference: { table: 'forum_posts', field: 'id', onDelete: 'CASCADE' } },
    parentCommentId: { type: 'uuid', reference: { table: 'forum_comments', field: 'id', onDelete: 'CASCADE' } },
    threadDepth: { type: 'integer', default: 0 },
    sequenceInThread: { type: 'integer', default: 1 },
    commentKind: {
      type: 'enum', enumName: 'forum_comment_kind_enum',
      enum: ['answer', 'reply', 'clarification_request', 'reply_to_clarification', 'internal_staff_note', 'system_note'],
      required: true, default: 'answer',
    },
    body: { type: 'text', required: true },
    bodyHtml: { type: 'text' },
    contentFormat: {
      type: 'enum', enumName: 'forum_comment_content_format_enum',
      enum: ['markdown', 'rich_html', 'plain_text', 'mdx'],
      default: 'markdown',
    },
    authorUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    authorContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    authorDisplayName: { type: 'string', length: 200 },
    authorAvatarUrl: { type: 'string', length: 1000 },
    isAnonymous: { type: 'boolean', default: false },
    isStaffReply: { type: 'boolean', default: false },
    isAiAssisted: { type: 'boolean', default: false },
    state: {
      type: 'enum', enumName: 'forum_comment_state_enum',
      enum: ['published', 'draft', 'in_review', 'edited', 'flagged', 'hidden_by_moderator', 'deleted_by_author', 'removed_by_moderator', 'spam'],
      required: true, default: 'published',
    },
    publishedAt: { type: 'datetime' },
    lastEditedAt: { type: 'datetime' },
    isAcceptedAnswer: { type: 'boolean', default: false },
    upvoteCount: { type: 'integer', default: 0 },
    downvoteCount: { type: 'integer', default: 0 },
    netVoteCount: { type: 'integer', default: 0 },
    replyCount: { type: 'integer', default: 0 },
    locale: { type: 'string', length: 10 },
    mentionedUserIdsJson: { type: 'jsonb' },
    attachmentsJson: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['postId', 'publishedAt'] },
    { columns: ['postId', 'netVoteCount'] },
    { columns: ['parentCommentId'] },
    { columns: ['authorUserId'] },
    { columns: ['state'] },
  ]
}
