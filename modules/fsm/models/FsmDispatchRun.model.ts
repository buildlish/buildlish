import { BaseModel, Model } from '@buildlish/core'

/**
 * FsmDispatchRun — a planning + dispatch cycle that assigns N work
 * orders to technicians for a date / shift, optimising for travel
 * time and skill match. The result is stored as a frozen plan with
 * the algorithm + inputs for audit.
 */
@Model({ tableName: 'fsm_dispatch_runs', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class FsmDispatchRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', length: 200 },
    dispatchDate: { type: 'date', required: true },
    shiftKind: { type: 'enum', enumName: 'fsm_dispatch_shift_kind_enum', enum: ['day', 'night', 'weekend', 'on_call'], default: 'day' },
    state: {
      type: 'enum', enumName: 'fsm_dispatch_run_state_enum',
      enum: ['draft', 'optimising', 'ready_for_approval', 'approved', 'dispatched', 'completed', 'cancelled'],
      default: 'draft', required: true,
    },
    algorithm: {
      type: 'enum', enumName: 'fsm_dispatch_algo_enum',
      enum: ['nearest_first', 'travel_optimised', 'skill_optimised', 'priority_first', 'manual', 'ai_or_tools', 'genetic'],
      default: 'travel_optimised',
    },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    workOrderIds: { type: 'jsonb' },
    technicianIds: { type: 'jsonb' },
    assignmentResult: { type: 'jsonb' },
    totalDriveDistanceKm: { type: 'decimal', precision: 9, scale: 2 },
    totalDriveMinutes: { type: 'integer' },
    avgSlackMinutes: { type: 'decimal', precision: 9, scale: 2 },
    unscheduledCount: { type: 'integer', default: 0 },
    optimisationDurationMs: { type: 'integer' },
    dispatchedAt: { type: 'datetime' },
    dispatchedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    notes: { type: 'text' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['dispatchDate', 'state'] },
    { columns: ['state'] },
    { columns: ['branchId'] },
  ]
}
