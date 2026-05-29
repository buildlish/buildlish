import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Timer — live stopwatch on a task. At most one `running` Timer per user.
 * Stopping commits a TimeEntry referencing this Timer for traceability.
 */
@Model({
  tableName: 'ts_timers',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Timer extends BaseModel {
  static schema = {
    id:        { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    userId:    { type: 'uuid', required: true,
                 reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },

    projectId: { type: 'uuid', required: true,
                 reference: { table: 'projects', field: 'id', onDelete: 'RESTRICT' } },
    taskId:    { type: 'uuid', reference: { table: 'project_tasks', field: 'id', onDelete: 'SET NULL' } },

    description: { type: 'string', length: 500 },
    activityType:{ type: 'string', length: 30 },

    // ── Timing ──
    startedAt:   { type: 'datetime', required: true, default: 'CURRENT_TIMESTAMP' },
    pausedAt:    { type: 'datetime' },
    stoppedAt:   { type: 'datetime' },
    accumulatedSeconds: { type: 'integer', default: 0,
                          help: 'Total elapsed seconds across pause cycles' },

    state: {
      type: 'enum',
      enumName: 'ts_timer_state_enum',
      enum: ['running', 'paused', 'stopped'],
      default: 'running',
      required: true,
    },

    // ── Linkage ──
    committedTimeEntryId: { type: 'uuid', reference: { table: 'ts_time_entries', field: 'id', onDelete: 'SET NULL' },
                            help: 'TimeEntry created on stop' },

    deviceLabel: { type: 'string', length: 100, help: '"MacBook Pro", "iPhone 15"' },
    isBillable:  { type: 'boolean', default: true },
    notes:       { type: 'text' },
  }

  static indexes = [
    { columns: ['userId', 'state'] },
    { columns: ['taskId'] },
  ]

  static async actionPause(ids: string[]) {
    for (const id of ids) {
      const t: any = await (this as any).findById(id)
      if (!t || t.state !== 'running') continue
      const elapsed = Math.floor((Date.now() - new Date(t.startedAt).getTime()) / 1000)
      await (this as any).update(id, { state: 'paused', pausedAt: new Date(), accumulatedSeconds: (t.accumulatedSeconds || 0) + elapsed })
    }
    return { effect: 'reload' as const, message: `${ids.length} timer(s) paused`, type: 'info' as const }
  }

  static async actionResume(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'running', startedAt: new Date(), pausedAt: null })
    }
    return { effect: 'reload' as const, message: `${ids.length} timer(s) resumed`, type: 'success' as const }
  }

  static async actionStop(ids: string[]) {
    for (const id of ids) {
      const t: any = await (this as any).findById(id)
      if (!t || t.state === 'stopped') continue
      const now = new Date()
      const elapsed = t.state === 'running'
        ? Math.floor((now.getTime() - new Date(t.startedAt).getTime()) / 1000)
        : 0
      await (this as any).update(id, { state: 'stopped', stoppedAt: now, accumulatedSeconds: (t.accumulatedSeconds || 0) + elapsed })
      eventBus.emit('ts:timer_stopped', { id, totalSeconds: (t.accumulatedSeconds || 0) + elapsed })
    }
    return { effect: 'reload' as const, message: `${ids.length} timer(s) stopped`, type: 'success' as const }
  }
}
