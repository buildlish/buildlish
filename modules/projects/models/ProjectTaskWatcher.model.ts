import { BaseModel, Model } from '@buildlish/core'

/**
 * Task Watcher — follower record. Subscribers receive notifications on
 * status changes, comments, attachments, deadline updates.
 *
 * Implicit subscriptions (assignee, reporter, mentioned users) are kept
 * in this table so a user can explicitly unsubscribe without breaking
 * the original relationship.
 */
@Model({
  tableName: 'project_task_watchers',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectTaskWatcher extends BaseModel {
  static schema = {
    id:     { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    taskId: { type: 'uuid', required: true,
              reference: { table: 'project_tasks', field: 'id', onDelete: 'CASCADE' } },

    userId:    { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'CASCADE' } },

    reason: {
      type: 'enum',
      enumName: 'project_watcher_reason_enum',
      enum: ['assignee', 'reporter', 'mentioned', 'manual', 'commented', 'auto_follow'],
      default: 'manual',
      required: true,
    },

    // What kinds of events to notify on. Empty = all defaults.
    notifyOnStatus:     { type: 'boolean', default: true },
    notifyOnComment:    { type: 'boolean', default: true },
    notifyOnAttachment: { type: 'boolean', default: true },
    notifyOnDueDate:    { type: 'boolean', default: true },

    isMuted: { type: 'boolean', default: false },
  }

  static indexes = [
    { columns: ['taskId', 'userId'], unique: true, where: '"userId" IS NOT NULL' },
    { columns: ['taskId', 'contactId'] },
    { columns: ['userId'] },
  ]
}
