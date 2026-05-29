import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Leave Request — an employee asking for time off.
 *
 *   draft → submitted → manager_approved → hr_approved (if required) → approved
 *                                                                  ↘ refused
 *                                                                  ↘ cancelled
 *
 * `numberOfDays` is computed from the date range minus weekends / public
 * holidays per the LeaveType rules. Approval drains the linked allocation's
 * remainingDays and pushes the employee into state=on_leave for the window.
 */
@Model({
  tableName: 'hr_leave_requests',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LeaveRequest extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },                 // LV/2025/0001
    employeeId: {
      type: 'uuid', required: true,
      reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' },
    },
    leaveTypeId: {
      type: 'uuid', required: true,
      reference: { table: 'hr_leave_types', field: 'id', onDelete: 'RESTRICT' },
    },
    allocationId: { type: 'uuid', reference: { table: 'hr_leave_allocations', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },

    // The window
    dateFrom: { type: 'date', required: true },
    dateTo: { type: 'date', required: true },

    // Granularity
    halfDay: { type: 'boolean', default: false },
    halfDayPeriod: {
      type: 'enum',
      enumName: 'hr_leave_request_half_day_enum',
      enum: ['morning', 'afternoon'],
    },
    hours: { type: 'decimal', precision: 6, scale: 2 },                    // when LeaveType.allowHourly

    // Computed
    numberOfDays: { type: 'decimal', precision: 8, scale: 2, default: '0' },

    // Why
    reason: { type: 'text' },
    attachmentUrl: { type: 'string', length: 500 },
    attachments: { type: 'jsonb' },                                        // [{ url, name, mime }]

    // Cover / handover
    coveredById: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    handoverNotes: { type: 'text' },

    // Workflow
    state: {
      type: 'enum',
      enumName: 'hr_leave_request_state_enum',
      enum: ['draft', 'submitted', 'manager_approved', 'hr_approved', 'approved', 'refused', 'cancelled'],
      default: 'draft',
      required: true,
    },
    submittedAt: { type: 'datetime' },
    managerApproverId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    managerApprovedAt: { type: 'datetime' },
    hrApproverId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    hrApprovedAt: { type: 'datetime' },
    refusedById: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    refusalReason: { type: 'string', length: 500 },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['employeeId', 'dateFrom'] },
    { columns: ['leaveTypeId'] },
    { columns: ['state'] },
    { columns: ['dateFrom', 'dateTo'] },
  ]

  // ─── Workflow actions ───────────────────────────────────────────────

  static async actionSubmit(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state !== 'draft') continue
      await (this as any).update(id, { state: 'submitted', submittedAt: now })
      eventBus.emit('leave_request:submitted', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} request(s) submitted`, type: 'info' as const }
  }

  static async actionManagerApprove(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || !['submitted'].includes(r.state)) continue
      await (this as any).update(id, { state: 'manager_approved', managerApprovedAt: now })
      eventBus.emit('leave_request:manager_approved', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} request(s) approved by manager`, type: 'success' as const }
  }

  static async actionHrApprove(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || !['manager_approved', 'submitted'].includes(r.state)) continue
      await (this as any).update(id, { state: 'approved', hrApprovedAt: now })
      eventBus.emit('leave_request:approved', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} request(s) approved`, type: 'success' as const }
  }

  static async actionRefuse(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'refused') continue
      await (this as any).update(id, { state: 'refused' })
      eventBus.emit('leave_request:refused', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} request(s) refused`, type: 'warning' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'cancelled') continue
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('leave_request:cancelled', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} request(s) cancelled`, type: 'info' as const }
  }
}
