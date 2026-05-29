import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Leave Allocation — how many days/hours an employee is entitled to for
 * a given leave type in a given period.
 *
 * Two ways an allocation is created:
 *   1. Annual run at year start (HR allocates everyone their entitlement)
 *   2. Accrual posting (monthly job adds N days based on LeaveType.accrualPerMonth)
 *
 * The Employee.leaveBalanceDays read-only field is the sum of validated
 * allocations minus approved requests, refreshed on save hooks.
 */
@Model({
  tableName: 'hr_leave_allocations',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LeaveAllocation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },                 // 'Annual leave 2025 — Alice'
    employeeId: {
      type: 'uuid', required: true,
      reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' },
    },
    leaveTypeId: {
      type: 'uuid', required: true,
      reference: { table: 'hr_leave_types', field: 'id', onDelete: 'RESTRICT' },
    },

    // Period this allocation applies to
    periodStart: { type: 'date', required: true },
    periodEnd: { type: 'date', required: true },

    // Numbers
    allocatedDays: { type: 'decimal', precision: 8, scale: 2, default: '0' },
    carryoverDays: { type: 'decimal', precision: 8, scale: 2, default: '0' },
    consumedDays: { type: 'decimal', precision: 8, scale: 2, default: '0' },     // refreshed by request hooks
    remainingDays: { type: 'decimal', precision: 8, scale: 2, default: '0' },    // allocatedDays + carryoverDays - consumedDays

    // Source
    source: {
      type: 'enum',
      enumName: 'hr_allocation_source_enum',
      enum: ['manual', 'annual_run', 'accrual', 'carryover', 'adjustment'],
      default: 'manual',
    },

    // Workflow
    state: {
      type: 'enum',
      enumName: 'hr_allocation_state_enum',
      enum: ['draft', 'confirmed', 'validated', 'refused', 'cancelled'],
      default: 'draft',
      required: true,
    },
    approverId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },
    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'leaveTypeId', 'periodStart'] },
    { columns: ['leaveTypeId'] },
    { columns: ['state'] },
  ]

  static async actionValidate(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'validated') continue
      await (this as any).update(id, { state: 'validated', approvedAt: now })
      eventBus.emit('leave_allocation:validated', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} allocation(s) validated`, type: 'success' as const }
  }

  static async actionRefuse(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'refused') continue
      await (this as any).update(id, { state: 'refused' })
      eventBus.emit('leave_allocation:refused', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} allocation(s) refused`, type: 'warning' as const }
  }
}
