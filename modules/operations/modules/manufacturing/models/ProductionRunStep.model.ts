import { BaseModel, Model } from '@buildlish/core'

/**
 * ProductionRunStep — execution record for one OperationStep inside a
 * ProductionRun. The actual "do this on this machine" row.
 *
 *   - Time stamps: planned vs actual start/end let the engine compute
 *     OEE and labour variance without a separate timekeeping table.
 *   - `attemptNumber` + `reworkOfStepId` capture rework cleanly — you
 *     see "second try after QC reject" as a sibling row, not buried in
 *     a chatter note.
 *   - `producedQtyAtThisStep` + `scrapQtyAtThisStep` let WIP cost roll
 *     forward step-by-step without scanning the whole run.
 */
@Model({
  tableName: 'ops_production_run_steps',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProductionRunStep extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    runId: { type: 'uuid', required: true, reference: { table: 'ops_production_runs', field: 'id', onDelete: 'CASCADE' } },
    operationStepId: { type: 'uuid', required: true, reference: { table: 'ops_operation_steps', field: 'id', onDelete: 'RESTRICT' } },
    sequence: { type: 'integer', required: true },

    workstationId: { type: 'uuid', reference: { table: 'ops_workstations', field: 'id', onDelete: 'SET NULL' } },
    operatorUserIds: { type: 'jsonb' },                                         // [user ids on this step]

    // ─── Timing ─────────────────────────────────────────────────────
    plannedStartAt: { type: 'datetime' },
    plannedEndAt: { type: 'datetime' },
    actualStartedAt: { type: 'datetime' },
    actualPausedAt: { type: 'datetime' },
    actualResumedAt: { type: 'datetime' },
    actualCompletedAt: { type: 'datetime' },

    plannedMinutes: { type: 'decimal', precision: 9, scale: 2 },
    actualMinutes: { type: 'decimal', precision: 9, scale: 2 },
    pausedMinutes: { type: 'decimal', precision: 9, scale: 2 },

    // ─── Output ─────────────────────────────────────────────────────
    targetQtyAtThisStep: { type: 'decimal', precision: 18, scale: 4 },
    producedQtyAtThisStep: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    scrapQtyAtThisStep: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    // ─── Quality ────────────────────────────────────────────────────
    qualityState: {
      type: 'enum',
      enumName: 'ops_production_run_step_quality_enum',
      enum: ['not_required', 'pending', 'passed', 'failed', 'partial', 'waived'],
      default: 'not_required',
    },
    qualityCheckIds: { type: 'jsonb' },                                         // [QualityCheck record ids]

    // ─── Rework chain ───────────────────────────────────────────────
    attemptNumber: { type: 'integer', default: 1 },
    reworkOfStepId: { type: 'uuid', reference: { table: 'ops_production_run_steps', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'ops_production_run_step_state_enum',
      enum: ['pending', 'ready', 'in_progress', 'paused', 'awaiting_quality', 'completed', 'skipped', 'cancelled'],
      required: true,
      default: 'pending',
    },

    // ─── Cost ───────────────────────────────────────────────────────
    laborCost: { type: 'decimal', precision: 24, scale: 6 },
    machineCost: { type: 'decimal', precision: 24, scale: 6 },
    overheadCost: { type: 'decimal', precision: 24, scale: 6 },
    currencyCode: { type: 'string', length: 3 },

    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['runId', 'sequence'] },
    { columns: ['operationStepId'] },
    { columns: ['workstationId', 'state'] },
    { columns: ['state'] },
    { columns: ['reworkOfStepId'] },
  ]
}
