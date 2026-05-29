import { BaseModel, Model } from '@buildlish/core'

/**
 * RecognitionSchedule — the planned forward-curve of revenue
 * recognition for one PerformanceObligation. Generates RecognitionStep
 * rows up front; each step posts to the GL as its `scheduledDate` arrives.
 *
 *   - One PO can have multiple schedules if cleanly bucketed: a hybrid
 *     "license + usage" PO has one ratable schedule + one usage-driven
 *     schedule.
 *   - On modification, the active schedule is *superseded* (not edited)
 *     so the audit trail is preserved.
 */
@Model({
  tableName: 'acc_recognition_schedules',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class RecognitionSchedule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    obligationId: { type: 'uuid', required: true, reference: { table: 'acc_performance_obligations', field: 'id', onDelete: 'CASCADE' } },
    contractId: { type: 'uuid', required: true, reference: { table: 'acc_revenue_contracts', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },
    name: { type: 'string', length: 200 },

    scheduleKind: {
      type: 'enum',
      enumName: 'acc_recognition_schedule_kind_enum',
      enum: ['ratable_monthly', 'ratable_daily', 'milestone', 'usage', 'percent_complete', 'point_in_time', 'custom'],
      required: true,
      default: 'ratable_monthly',
    },

    startDate: { type: 'date', required: true },
    endDate: { type: 'date' },
    totalPeriods: { type: 'integer' },                                                          // computed (e.g. 12 monthly)
    amountToRecognize: { type: 'decimal', precision: 24, scale: 6, required: true },

    // For percent-complete
    measurementBasis: {
      type: 'enum',
      enumName: 'acc_recognition_measurement_basis_enum',
      enum: ['none', 'hours_worked', 'costs_incurred', 'units_delivered', 'survey'],
      default: 'none',
    },
    estimatedTotalUnits: { type: 'decimal', precision: 18, scale: 4 },
    unitsRecognizedToDate: { type: 'decimal', precision: 18, scale: 4 },

    // For milestone
    milestones: { type: 'jsonb' },                                                              // [{name, date, amount, status}]

    // For usage
    usageMeterCode: { type: 'string', length: 100 },
    pricePerUsageUnit: { type: 'decimal', precision: 18, scale: 6 },

    // Custom formula
    formula: { type: 'jsonb' },                                                                 // {expr, variables}

    // ─── State / supersession ───────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_recognition_schedule_state_enum',
      enum: ['draft', 'active', 'paused', 'completed', 'superseded', 'cancelled'],
      required: true,
      default: 'draft',
    },
    supersededByScheduleId: { type: 'uuid', reference: { table: 'acc_recognition_schedules', field: 'id', onDelete: 'SET NULL' } },
    supersededAt: { type: 'date' },
    supersessionReason: { type: 'string', length: 300 },

    // Cached
    stepsGenerated: { type: 'integer', default: 0 },
    stepsPosted: { type: 'integer', default: 0 },
    amountRecognized: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    amountRemaining: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['obligationId', 'state'] },
    { columns: ['contractId'] },
    { columns: ['startDate', 'endDate'] },
    { columns: ['supersededByScheduleId'] },
  ]
}
