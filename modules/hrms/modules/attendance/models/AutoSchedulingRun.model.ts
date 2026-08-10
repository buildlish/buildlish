import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * AutoSchedulingRun — one invocation of the shift auto-scheduler for a
 * branch + date range. Persists the inputs, the objective-score
 * outcome, and pointers to every AiSuggestion + ShiftRoster row the
 * run produced.
 *
 * This is what the manager sees when they click "AI schedule week of
 * 2026-07-13": one row per run, a diff card, and accept/reject each
 * proposed assignment individually — or accept the whole batch.
 *
 * A run also owns the audit trail: which forecast rows were satisfied,
 * which were left short, and what the manager's overrides were. Feeds
 * the SkillProposer refactor loop so the recommender learns from
 * repeated manager corrections.
 */
@Model({
  tableName: 'hr_auto_scheduling_runs',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'One invocation of the shift auto-scheduler for a branch + date range. Produces AiSuggestions on ShiftRoster.',
    module: 'hrms.attendance',
    nameField: 'code',
    summaryFields: ['code', 'branchId', 'periodStart', 'periodEnd', 'state', 'coverageScorePercent'],
  },
})
export class AutoSchedulingRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', length: 200 },
    description: { type: 'text' },

    branchId: { type: 'uuid', required: true, reference: { table: 'hr_branches', field: 'id', onDelete: 'CASCADE' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    policyId: { type: 'uuid', reference: { table: 'hr_scheduling_policies', field: 'id', onDelete: 'SET NULL' } },

    periodStart: { type: 'date', required: true },
    periodEnd: { type: 'date', required: true },

    // Provenance
    triggeredByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    triggerReason: {
      type: 'enum',
      enumName: 'hr_scheduling_trigger_enum',
      enum: ['manual', 'scheduled_cron', 'forecast_updated', 'headcount_shortfall_alert', 'shift_swap_accepted', 'absence_reported', 'new_hire_added'],
      default: 'manual',
    },
    triggerContext: { type: 'jsonb' },

    // The AI leash
    aiSkillCode: { type: 'string', length: 100, default: 'attendance.recommend_roster' },
    aiRunId: { type: 'uuid', reference: { table: 'ai_runs', field: 'id', onDelete: 'SET NULL' } },
    aiModel: { type: 'string', length: 100 },
    aiPromptTokens: { type: 'integer' },
    aiCompletionTokens: { type: 'integer' },
    aiCostUsd: { type: 'decimal', precision: 12, scale: 6 },
    aiDurationMs: { type: 'integer' },

    // Objective outcome
    forecastSlotsConsidered: { type: 'integer' },
    slotsFilled: { type: 'integer' },
    slotsUnderfilled: { type: 'integer' },
    slotsOverfilled: { type: 'integer' },
    coverageScorePercent: { type: 'decimal', precision: 5, scale: 2, help: 'How close we came to hitting all requiredHeadcount. 100 = perfect coverage.' },
    fairnessScorePercent: { type: 'decimal', precision: 5, scale: 2, help: 'How evenly the load is distributed. Higher = fairer.' },
    preferenceScorePercent: { type: 'decimal', precision: 5, scale: 2, help: 'How well individual EmployeeShiftPreferences are honoured.' },
    predictedLabourCost: { type: 'decimal', precision: 18, scale: 2 },
    predictedOvertimeHours: { type: 'decimal', precision: 8, scale: 2 },
    predictedNightHours: { type: 'decimal', precision: 8, scale: 2 },
    predictedWeekendHours: { type: 'decimal', precision: 8, scale: 2 },
    currencyCode: { type: 'string', length: 10 },

    // Suggestion counters
    suggestionsProposed: { type: 'integer', default: 0 },
    suggestionsAccepted: { type: 'integer', default: 0 },
    suggestionsModified: { type: 'integer', default: 0 },
    suggestionsRejected: { type: 'integer', default: 0 },
    suggestionsExpired: { type: 'integer', default: 0 },
    suggestionsAutoApplied: { type: 'integer', default: 0 },

    // Constraint violation summary
    violationsCount: { type: 'integer', default: 0 },
    violationsSummary: { type: 'jsonb', help: 'Array of {kind, employeeId, forecastId, severity, note}.' },
    unfilledSlotsSummary: { type: 'jsonb' },
    rationaleMarkdown: { type: 'text', help: 'The AI\'s narrative explanation of why it made these choices.' },

    state: {
      type: 'enum',
      enumName: 'hr_scheduling_run_state_enum',
      enum: ['queued', 'running', 'proposed', 'partially_applied', 'applied', 'rejected', 'superseded', 'failed', 'archived'],
      default: 'queued',
      required: true,
    },
    startedAt: { type: 'datetime' },
    finishedAt: { type: 'datetime' },
    appliedAt: { type: 'datetime' },
    appliedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    supersededByRunId: { type: 'uuid', reference: { table: 'hr_auto_scheduling_runs', field: 'id', onDelete: 'SET NULL' } },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['branchId', 'periodStart'] },
    { columns: ['state'] },
    { columns: ['aiRunId'] },
  ]

  static async actionApplyAll(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'applied') continue
      await (this as any).update(id, { state: 'applied', appliedAt: new Date() })
      eventBus.emit('auto_scheduling_run:applied', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} scheduling run(s) applied`, type: 'success' as const }
  }

  static async actionReject(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'rejected') continue
      await (this as any).update(id, { state: 'rejected' })
      eventBus.emit('auto_scheduling_run:rejected', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} scheduling run(s) rejected`, type: 'warning' as const }
  }
}
