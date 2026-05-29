import { BaseModel, Model } from '@buildlish/core'

/**
 * Portal Feedback — comment / NPS rating / approval / change request
 * submitted by a client through the portal. Aggregated as a feedback
 * stream on the project; high-priority ones notify the project manager.
 */
@Model({
  tableName: 'project_portal_feedback',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectPortalFeedback extends BaseModel {
  static schema = {
    id:        { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    projectId: { type: 'uuid', required: true,
                 reference: { table: 'projects', field: 'id', onDelete: 'CASCADE' } },

    fromUserId:    { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    fromContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },

    kind: {
      type: 'enum',
      enumName: 'portal_feedback_kind_enum',
      enum: ['comment', 'nps', 'csat', 'approval', 'change_request', 'complaint', 'compliment'],
      default: 'comment',
      required: true,
    },

    // ── About what ──
    aboutModel:   { type: 'string', length: 60,
                    help: 'e.g. projects | project_milestones | project_documents | project_tasks' },
    aboutId:      { type: 'uuid' },

    subject: { type: 'string', length: 200 },
    body:    { type: 'text', required: true },

    rating:  { type: 'integer', help: 'NPS 0..10 / CSAT 1..5' },
    sentiment:{ type: 'decimal', precision: 4, scale: 3,
                help: '-1..+1 (computed by NLP)' },

    // ── State ──
    state: {
      type: 'enum',
      enumName: 'portal_feedback_state_enum',
      enum: ['new', 'acknowledged', 'in_progress', 'resolved', 'closed'],
      default: 'new',
      required: true,
    },
    acknowledgedAt: { type: 'datetime' },
    resolvedAt:     { type: 'datetime' },
    handledById:    { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    response:       { type: 'text' },

    // ── Linkage ──
    convertedToTaskId:  { type: 'uuid', reference: { table: 'project_tasks', field: 'id', onDelete: 'SET NULL' } },
    convertedToRiskId:  { type: 'uuid', reference: { table: 'project_risks', field: 'id', onDelete: 'SET NULL' } },

    isAnonymous: { type: 'boolean', default: false },
  }

  static indexes = [
    { columns: ['projectId', 'state'] },
    { columns: ['kind'] },
    { columns: ['fromUserId'] },
  ]
}
