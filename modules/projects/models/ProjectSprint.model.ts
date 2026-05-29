import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Project Sprint — fixed-duration iteration (1-4 weeks typically) inside a project.
 *
 * Tasks are assigned to sprints; velocity = sum of completed story points
 * per sprint. Reports use this for burn-down and capacity planning.
 */
@Model({
  tableName: 'project_sprints',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectSprint extends BaseModel {
  static schema = {
    id:        { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    projectId: { type: 'uuid', required: true,
                 reference: { table: 'projects', field: 'id', onDelete: 'CASCADE' } },

    name:        { type: 'string', required: true, length: 200 },
    code:        { type: 'string', length: 60 },                 // e.g. SPR-2026-W12
    description: { type: 'text' },
    goal:        { type: 'string', length: 500 },                // 1-sentence sprint goal

    // ── Schedule ──
    startDate:    { type: 'date', required: true },
    endDate:      { type: 'date', required: true },
    completedAt:  { type: 'datetime' },

    // ── State ──
    state: {
      type: 'enum',
      enumName: 'project_sprint_state_enum',
      enum: ['planning', 'active', 'review', 'completed', 'cancelled'],
      default: 'planning',
      required: true,
    },

    // ── Capacity ──
    plannedPoints:    { type: 'decimal', precision: 8, scale: 2, default: '0' },
    completedPoints:  { type: 'decimal', precision: 8, scale: 2, default: '0' },
    plannedHours:     { type: 'decimal', precision: 8, scale: 2, default: '0' },
    actualHours:      { type: 'decimal', precision: 8, scale: 2, default: '0' },
    taskCount:        { type: 'integer', default: 0 },
    completedTaskCount: { type: 'integer', default: 0 },

    // ── Outcomes ──
    retrospectiveNotes: { type: 'text' },
    demoUrl:            { type: 'url', length: 500 },

    sequence: { type: 'integer', default: 10 },
  }

  static indexes = [
    { columns: ['projectId', 'sequence'] },
    { columns: ['state', 'startDate'] },
  ]

  static async actionStart(ids: string[]) {
    for (const id of ids) {
      const s: any = await (this as any).findById(id)
      if (!s || s.state !== 'planning') continue
      await (this as any).update(id, { state: 'active' })
      eventBus.emit('project:sprint_started', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} sprint(s) started`, type: 'success' as const }
  }

  static async actionEnterReview(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'review' })
    return { effect: 'reload' as const, message: `${ids.length} sprint(s) in review`, type: 'info' as const }
  }

  static async actionComplete(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'completed', completedAt: new Date() })
      eventBus.emit('project:sprint_completed', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} sprint(s) completed`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'cancelled' })
    return { effect: 'reload' as const, message: `${ids.length} sprint(s) cancelled`, type: 'warning' as const }
  }
}
