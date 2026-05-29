import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Project Task — a unit of work inside a project. Lightweight kanban
 * style with state machine (backlog → todo → in_progress → done).
 *
 * Time tracking, dependencies, and subtasks are handled here so the
 * project module is self-contained.
 */
@Model({
  tableName: 'project_tasks',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectTask extends BaseModel {
  static schema = {
    id:           { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    projectId:    { type: 'uuid', required: true,
                    reference: { table: 'projects', field: 'id', onDelete: 'CASCADE' } },
    milestoneId:  { type: 'uuid', reference: { table: 'project_milestones', field: 'id', onDelete: 'SET NULL' } },
    parentTaskId: { type: 'uuid', reference: { table: 'project_tasks', field: 'id', onDelete: 'SET NULL' } },

    sprintId:    { type: 'uuid', reference: { table: 'project_sprints', field: 'id', onDelete: 'SET NULL' } },

    name:        { type: 'string', required: true, length: 250 },
    description: { type: 'text' },
    sequence:    { type: 'integer', default: 10 },

    // Agile sizing
    storyPoints: { type: 'decimal', precision: 6, scale: 2 },

    state: {
      type: 'enum',
      enumName: 'project_task_state_enum',
      enum: ['backlog', 'todo', 'in_progress', 'in_review', 'blocked', 'done', 'cancelled'],
      default: 'backlog',
      required: true,
    },
    priority: {
      type: 'enum',
      enumName: 'project_task_priority_enum',
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal',
    },

    // ── Assignment ──
    assigneeId:  { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    reporterId:  { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    reviewerId:  { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ── Schedule ──
    startDate:    { type: 'date' },
    dueDate:      { type: 'date' },
    completedAt:  { type: 'datetime' },

    // ── Effort ──
    estimatedHours: { type: 'decimal', precision: 8, scale: 2 },
    actualHours:    { type: 'decimal', precision: 8, scale: 2, default: '0' },
    isBillable:     { type: 'boolean', default: true },

    // ── Display ──
    color:    { type: 'string', length: 20 },
    tags:     { type: 'jsonb' },
    attachments: { type: 'jsonb' },
    checklist:   { type: 'jsonb' },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['projectId', 'state'] },
    { columns: ['assigneeId', 'state'] },
    { columns: ['parentTaskId'] },
    { columns: ['dueDate'] },
    { columns: ['milestoneId'] },
  ]

  static async actionStart(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'in_progress' })
    return { effect: 'reload' as const, message: `${ids.length} task(s) started`, type: 'info' as const }
  }

  static async actionRequestReview(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'in_review' })
    return { effect: 'reload' as const, message: `${ids.length} task(s) sent for review`, type: 'info' as const }
  }

  static async actionBlock(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'blocked' })
    return { effect: 'reload' as const, message: `${ids.length} task(s) blocked`, type: 'warning' as const }
  }

  static async actionComplete(ids: string[]) {
    for (const id of ids) {
      const t: any = await (this as any).findById(id)
      if (!t || t.state === 'done') continue
      await (this as any).update(id, { state: 'done', completedAt: new Date() })
      eventBus.emit('project:task_completed', { id, ...t })
    }
    return { effect: 'reload' as const, message: `${ids.length} task(s) completed`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'cancelled' })
    return { effect: 'reload' as const, message: `${ids.length} task(s) cancelled`, type: 'warning' as const }
  }
}
