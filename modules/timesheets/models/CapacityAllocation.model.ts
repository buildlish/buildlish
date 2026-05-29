import { BaseModel, Model } from '@buildlish/core'

/**
 * Capacity Allocation — planned hours for a user × project × week.
 *
 * Drives the resource planning view (heat-map of who is over/under
 * allocated). Compared against actual TimeEntry hours to spot creep.
 */
@Model({
  tableName: 'ts_capacity_allocations',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CapacityAllocation extends BaseModel {
  static schema = {
    id:        { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    userId:    { type: 'uuid', required: true,
                 reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },
    projectId: { type: 'uuid', required: true,
                 reference: { table: 'projects', field: 'id', onDelete: 'CASCADE' } },
    sprintId:  { type: 'uuid', reference: { table: 'project_sprints', field: 'id', onDelete: 'SET NULL' } },
    taskId:    { type: 'uuid', reference: { table: 'project_tasks', field: 'id', onDelete: 'SET NULL' } },

    // ── Period ──
    periodStart: { type: 'date', required: true },
    periodEnd:   { type: 'date', required: true },

    // ── Planned / actual ──
    plannedHours:  { type: 'decimal', precision: 8, scale: 2, required: true },
    actualHours:   { type: 'decimal', precision: 8, scale: 2, default: '0',
                     help: 'Auto-summed from TimeEntry on save' },
    remainingHours:{ type: 'decimal', precision: 8, scale: 2 },

    // ── Allocation kind ──
    allocationKind: {
      type: 'enum',
      enumName: 'ts_capacity_kind_enum',
      enum: ['committed', 'tentative', 'placeholder'],
      default: 'committed',
      required: true,
    },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['userId', 'periodStart'] },
    { columns: ['projectId', 'periodStart'] },
    { columns: ['sprintId'] },
  ]
}
