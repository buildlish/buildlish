import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Project Update — periodic stakeholder status snapshot.
 *
 *   "On track" / "At risk" / "Off track" with narrative, highlights,
 *   blockers, next steps. Sent to clients via the project portal as a
 *   weekly/biweekly status email.
 */
@Model({
  tableName: 'project_updates',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectUpdate extends BaseModel {
  static schema = {
    id:        { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    projectId: { type: 'uuid', required: true,
                 reference: { table: 'projects', field: 'id', onDelete: 'CASCADE' } },
    name:      { type: 'string', required: true, length: 200,
                 help: 'e.g. "Sprint 12 status — week of 2026-06-01"' },
    updateDate:{ type: 'date', required: true },

    status: {
      type: 'enum',
      enumName: 'project_update_status_enum',
      enum: ['on_track', 'at_risk', 'off_track', 'on_hold', 'completed', 'to_define'],
      default: 'on_track',
      required: true,
    },

    // ── Narrative (sent to clients via portal) ──
    summary:       { type: 'text', help: 'Headline — 1-2 sentence executive summary' },
    progressNotes: { type: 'text' },
    highlights:    { type: 'text', help: 'What went well' },
    blockers:      { type: 'text', help: 'What is in the way' },
    nextSteps:     { type: 'text' },
    askOfClient:   { type: 'text', help: 'What we need from the customer' },

    // ── Numbers at snapshot time ──
    progressPercent:     { type: 'decimal', precision: 5, scale: 2 },
    spentAmount:         { type: 'decimal', precision: 18, scale: 4 },
    budgetAmount:        { type: 'decimal', precision: 18, scale: 4 },
    hoursLogged:         { type: 'decimal', precision: 10, scale: 2 },
    completedTaskCount:  { type: 'integer' },
    openTaskCount:       { type: 'integer' },
    overdueTaskCount:    { type: 'integer' },
    openRiskCount:       { type: 'integer' },

    // ── Distribution ──
    visibleToClient:   { type: 'boolean', default: true },
    isPublished:       { type: 'boolean', default: false },
    publishedAt:       { type: 'datetime' },
    publishedById:     { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    sentEmailAt:       { type: 'datetime' },
    emailRecipientIds: { type: 'jsonb', help: 'Array of contact ids that received this update' },

    authorId:  { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
  }

  static indexes = [
    { columns: ['projectId', 'updateDate'] },
    { columns: ['status'] },
    { columns: ['isPublished'] },
  ]

  static async actionPublish(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { isPublished: true, publishedAt: new Date() })
      eventBus.emit('project:update_published', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} update(s) published to clients`, type: 'success' as const }
  }

  static async actionSendEmail(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { sentEmailAt: new Date() })
      eventBus.emit('project:update_emailed', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} update(s) emailed`, type: 'info' as const }
  }
}
