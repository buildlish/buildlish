import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * ForumPost — a top-level thread. Question, discussion, announcement,
 * tutorial, show-and-tell, bug report. Carries vote counts, view
 * counts, accepted-answer pointer, lock state, and the
 * escalate-to-helpdesk hook for support requests.
 */
@Model({ tableName: 'forum_posts', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class ForumPost extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    communityId: { type: 'uuid', required: true, reference: { table: 'forum_communities', field: 'id', onDelete: 'CASCADE' } },
    categoryId: { type: 'uuid', reference: { table: 'forum_categories', field: 'id', onDelete: 'SET NULL' } },
    title: { type: 'string', required: true, length: 500 },
    slug: { type: 'string', length: 500 },
    body: { type: 'text' },
    bodyHtml: { type: 'text' },
    contentFormat: {
      type: 'enum', enumName: 'forum_post_content_format_enum',
      enum: ['markdown', 'rich_html', 'plain_text', 'mdx'],
      default: 'markdown',
    },
    postKind: {
      type: 'enum', enumName: 'forum_post_kind_enum',
      enum: ['question', 'discussion', 'announcement', 'show_and_tell', 'tutorial', 'feature_request', 'bug_report', 'changelog', 'poll', 'job_post', 'general'],
      required: true, default: 'question',
    },
    state: {
      type: 'enum', enumName: 'forum_post_state_enum',
      enum: ['draft', 'in_review_pre_publish', 'published', 'answered', 'closed_by_op', 'closed_by_moderator', 'merged', 'locked_no_replies', 'archived', 'deleted_by_op', 'removed_by_moderator', 'flagged_for_review', 'spam'],
      required: true, default: 'published',
    },
    authorUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    authorContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    authorDisplayName: { type: 'string', length: 200 },
    authorAvatarUrl: { type: 'string', length: 1000 },
    isAnonymous: { type: 'boolean', default: false },
    publishedAt: { type: 'datetime' },
    lastEditedAt: { type: 'datetime' },
    lastActivityAt: { type: 'datetime' },
    pinnedUntil: { type: 'datetime' },
    isPinned: { type: 'boolean', default: false },
    isFeatured: { type: 'boolean', default: false },
    isLocked: { type: 'boolean', default: false },
    lockedReason: { type: 'string', length: 500 },
    isNsfw: { type: 'boolean', default: false },
    acceptedAnswerCommentId: { type: 'uuid', reference: { table: 'forum_comments', field: 'id', onDelete: 'SET NULL' } },
    acceptedAt: { type: 'datetime' },
    viewCount: { type: 'integer', default: 0 },
    upvoteCount: { type: 'integer', default: 0 },
    downvoteCount: { type: 'integer', default: 0 },
    netVoteCount: { type: 'integer', default: 0 },
    commentCount: { type: 'integer', default: 0 },
    bookmarkCount: { type: 'integer', default: 0 },
    shareCount: { type: 'integer', default: 0 },
    pollOptionsJson: { type: 'jsonb' },
    pollClosesAt: { type: 'datetime' },
    pollVotesCount: { type: 'integer', default: 0 },
    knowledgeArticleId: { type: 'uuid', reference: { table: 'knowledge_articles', field: 'id', onDelete: 'SET NULL' } },
    escalatedHelpdeskTicketId: { type: 'uuid', reference: { table: 'helpdesk_tickets', field: 'id', onDelete: 'SET NULL' } },
    locale: { type: 'string', length: 10 },
    tags: { type: 'tags' },
    seoMetaTitle: { type: 'string', length: 300 },
    seoMetaDescription: { type: 'string', length: 500 },
    coverImageUrl: { type: 'string', length: 1000 },
    customFields: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['communityId', 'state'] },
    { columns: ['communityId', 'lastActivityAt'] },
    { columns: ['categoryId', 'state'] },
    { columns: ['authorUserId', 'state'] },
    { columns: ['postKind', 'state'] },
    { columns: ['publishedAt'] },
  ]

  static async actionMarkAnswered(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'answered', acceptedAt: now })
      eventBus.emit('forum:post_answered', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} post(s) marked answered`, type: 'success' as const }
  }

  static async actionPin(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { isPinned: true })
      eventBus.emit('forum:post_pinned', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} post(s) pinned`, type: 'info' as const }
  }

  static async actionLock(ids: string[], reason?: string) {
    for (const id of ids) {
      await (this as any).update(id, { isLocked: true, lockedReason: reason, state: 'locked_no_replies' })
      eventBus.emit('forum:post_locked', { id, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} post(s) locked`, type: 'warning' as const }
  }

  static async actionEscalateToHelpdesk(ids: string[]) {
    for (const id of ids) eventBus.emit('forum:escalate_to_helpdesk', { id })
    return { effect: 'reload' as const, message: `${ids.length} post(s) queued for helpdesk escalation`, type: 'info' as const }
  }
}
