import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Task Comment — threaded discussion on a task.
 *
 * Visible to project collaborators per their access level. If
 * `isClientVisible` is true, the comment shows up in the project portal.
 * @-mentions trigger notifications via the notification module.
 */
@Model({
  tableName: 'project_task_comments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectTaskComment extends BaseModel {
  static schema = {
    id:           { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    taskId:       { type: 'uuid', required: true,
                    reference: { table: 'project_tasks', field: 'id', onDelete: 'CASCADE' } },
    parentCommentId: { type: 'uuid',
                       reference: { table: 'project_task_comments', field: 'id', onDelete: 'CASCADE' } },

    body:        { type: 'text', required: true },
    bodyFormat: {
      type: 'enum',
      enumName: 'project_comment_format_enum',
      enum: ['plain', 'markdown', 'html'],
      default: 'markdown',
    },

    authorId:        { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    authorContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' },
                       help: 'Set when the comment is from a portal client, not an internal user' },

    isClientVisible: { type: 'boolean', default: false },
    isPinned:        { type: 'boolean', default: false },
    isResolved:      { type: 'boolean', default: false,
                       help: 'For threads — true once the conversation is done' },

    mentionedUserIds: { type: 'jsonb', help: 'Array of user ids @-mentioned' },
    attachmentUrls:   { type: 'jsonb' },
    reactionCounts:   { type: 'jsonb', help: 'e.g. { "👍": 3, "🎉": 1 }' },

    editedAt: { type: 'datetime' },
  }

  static indexes = [
    { columns: ['taskId', 'createdAt'] },
    { columns: ['parentCommentId'] },
    { columns: ['authorId'] },
  ]

  static async actionResolve(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { isResolved: true })
    eventBus.emit('project:comment_resolved', { ids })
    return { effect: 'reload' as const, message: `${ids.length} thread(s) resolved`, type: 'success' as const }
  }

  static async actionPin(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { isPinned: true })
    return { effect: 'reload' as const, message: `${ids.length} comment(s) pinned`, type: 'info' as const }
  }
}
