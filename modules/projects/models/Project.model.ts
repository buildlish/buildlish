import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Project — a unit of work with a defined scope, budget, and timeline.
 *
 * Referenced across the ERP as the analytic dimension target. A SalesOrder
 * line, a PurchaseOrderLine, a JournalLine, or an Asset can all carry
 * `projectId` so revenue, costs, and capital are tracked per project for
 * profitability and burn analysis.
 *
 * Stages give kanban support; milestones give time-based deliverables;
 * members are users with a role on the project (manager/contributor/viewer).
 */
@Model({
  tableName: 'projects',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Project extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // ── Identity ──
    name:        { type: 'string', required: true, length: 200 },
    code:        { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    // ── Lifecycle ──
    state: {
      type: 'enum',
      enumName: 'project_state_enum',
      enum: ['draft', 'in_progress', 'on_hold', 'completed', 'cancelled'],
      default: 'draft',
      required: true,
    },
    stageId: { type: 'uuid', reference: { table: 'project_stages', field: 'id', onDelete: 'SET NULL' } },
    priority: {
      type: 'enum',
      enumName: 'project_priority_enum',
      enum: ['low', 'normal', 'high', 'critical'],
      default: 'normal',
    },

    // ── Parties ──
    partnerId:    { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' },
                    help: 'Customer the project is delivered for' },
    managerId:    { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    sponsorId:    { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    branchId:     { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    companyId:    { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    parentProjectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' },
                       help: 'Sub-project parent' },

    // ── Schedule ──
    startDate: { type: 'date' },
    endDate:   { type: 'date' },
    actualStartDate: { type: 'date' },
    actualEndDate:   { type: 'date' },

    // ── Financials ──
    currencyId:    { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    currencyCode:  { type: 'string', length: 3 },
    budgetAmount:  { type: 'decimal', precision: 18, scale: 4, default: '0' },
    spentAmount:   { type: 'decimal', precision: 18, scale: 4, default: '0' },
    invoicedAmount:{ type: 'decimal', precision: 18, scale: 4, default: '0' },
    paidAmount:    { type: 'decimal', precision: 18, scale: 4, default: '0' },

    // ── Billing ──
    billingType: {
      type: 'enum',
      enumName: 'project_billing_type_enum',
      enum: ['none', 'fixed_price', 'time_and_materials', 'milestone', 'retainer'],
      default: 'none',
    },
    hourlyRate:  { type: 'decimal', precision: 12, scale: 4 },
    retainerAmount: { type: 'decimal', precision: 18, scale: 4 },

    // ── Progress ──
    progressPercent: { type: 'decimal', precision: 5, scale: 2, default: '0' },
    milestoneCount:  { type: 'integer', default: 0 },
    completedMilestoneCount: { type: 'integer', default: 0 },
    taskCount:       { type: 'integer', default: 0 },
    completedTaskCount: { type: 'integer', default: 0 },

    // ── Misc ──
    color:  { type: 'string', length: 20 },
    icon:   { type: 'string', length: 100 },
    tags:   { type: 'jsonb' },
    isPublic: { type: 'boolean', default: false },
    isBillable: { type: 'boolean', default: true },
    isActive:  { type: 'boolean', default: true },
    customFields: { type: 'jsonb' },
    notes:  { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state'] },
    { columns: ['partnerId'] },
    { columns: ['managerId'] },
    { columns: ['parentProjectId'] },
    { columns: ['startDate', 'endDate'] },
  ]

  // ─── Workflow actions ────────────────────────────────────────────────

  static async actionStart(ids: string[]) {
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || p.state !== 'draft') continue
      await (this as any).update(id, { state: 'in_progress', actualStartDate: p.actualStartDate || new Date() })
      eventBus.emit('project:started', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} project(s) started`, type: 'success' as const }
  }

  static async actionHold(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'on_hold' })
    return { effect: 'reload' as const, message: `${ids.length} project(s) on hold`, type: 'warning' as const }
  }

  static async actionResume(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'in_progress' })
    return { effect: 'reload' as const, message: `${ids.length} project(s) resumed`, type: 'info' as const }
  }

  static async actionComplete(ids: string[]) {
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p) continue
      await (this as any).update(id, { state: 'completed', actualEndDate: new Date(), progressPercent: 100 })
      eventBus.emit('project:completed', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} project(s) completed`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('project:cancelled', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} project(s) cancelled`, type: 'warning' as const }
  }
}
