import { BaseModel, Model } from '@buildlish/core'

/**
 * OperationStep — a single routing step in a Recipe (cut, weld, paint,
 * test, package). Equivalent to ERPNext's "Operation" or Odoo's
 * `mrp.routing.workcenter`, but kept on the Recipe directly — no separate
 * Routing entity to maintain.
 *
 *   - `dependsOnStepIds` (jsonb) supports DAG routing — multiple parallel
 *     steps that must complete before the next. Odoo only supports linear.
 *   - `qualityCheckIds` declared inline; quality module hooks read them
 *     when generating QualityChecks for a ProductionStep.
 *   - `cycleTimeMode` (`per_unit` / `per_batch` / `fixed_setup_plus_per_unit`)
 *     handles realistic labour costing.
 */
@Model({
  tableName: 'ops_operation_steps',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class OperationStep extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    recipeId: { type: 'uuid', required: true, reference: { table: 'ops_recipes', field: 'id', onDelete: 'CASCADE' } },
    code: { type: 'string', length: 60 },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    sequence: { type: 'integer', default: 1 },

    workstationId: { type: 'uuid', reference: { table: 'ops_workstations', field: 'id', onDelete: 'SET NULL' } },
    isOptional: { type: 'boolean', default: false },
    isQualityGate: { type: 'boolean', default: false },                         // run blocks until quality check passes

    // ─── Cycle / setup time ─────────────────────────────────────────
    cycleTimeMode: {
      type: 'enum',
      enumName: 'ops_op_cycle_time_mode_enum',
      enum: ['per_unit', 'per_batch', 'fixed_setup_plus_per_unit', 'fixed_total'],
      required: true,
      default: 'per_unit',
    },
    cycleTimeMinutesPerUnit: { type: 'decimal', precision: 9, scale: 4 },
    setupTimeMinutes: { type: 'decimal', precision: 9, scale: 2 },
    teardownTimeMinutes: { type: 'decimal', precision: 9, scale: 2 },

    // ─── Cost ───────────────────────────────────────────────────────
    standardLaborCostPerHour: { type: 'decimal', precision: 18, scale: 4 },
    standardOverheadCostPerHour: { type: 'decimal', precision: 18, scale: 4 },

    // ─── Routing graph (DAG support) ────────────────────────────────
    dependsOnStepIds: { type: 'jsonb' },                                        // [other OperationStep ids]
    parallelGroup: { type: 'string', length: 60 },                              // steps in same group run in parallel

    // ─── Quality / instructions ─────────────────────────────────────
    qualityCheckIds: { type: 'jsonb' },                                         // [QualityCheck template ids]
    workInstructionsUrl: { type: 'string', length: 500 },
    workInstructionsMarkdown: { type: 'text' },

    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['recipeId', 'sequence'] },
    { columns: ['workstationId'] },
    { columns: ['code'] },
  ]
}
