import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Project Milestone — a date-based deliverable. For milestone-billed
 * projects, each completed milestone triggers an invoice line.
 */
@Model({
  tableName: 'project_milestones',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectMilestone extends BaseModel {
  static schema = {
    id:          { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    projectId:   { type: 'uuid', required: true,
                   reference: { table: 'projects', field: 'id', onDelete: 'CASCADE' } },
    name:        { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    sequence:    { type: 'integer', default: 10 },

    // ── Schedule ──
    dueDate:     { type: 'date' },
    completedAt: { type: 'datetime' },

    // ── State ──
    state: {
      type: 'enum',
      enumName: 'project_milestone_state_enum',
      enum: ['pending', 'in_progress', 'completed', 'cancelled'],
      default: 'pending',
      required: true,
    },

    // ── Billing ──
    isBillable:    { type: 'boolean', default: false },
    billableAmount:{ type: 'decimal', precision: 18, scale: 4, default: '0' },
    currencyId:    { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    currencyCode:  { type: 'string', length: 3 },
    invoiceLineId: { type: 'uuid', reference: { table: 'acc_invoice_lines', field: 'id', onDelete: 'SET NULL' },
                     help: 'Set when an invoice line is generated for this milestone' },

    // ── Ownership ──
    assigneeId:  { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    notes:       { type: 'text' },
  }

  static indexes = [
    { columns: ['projectId', 'sequence'] },
    { columns: ['state', 'dueDate'] },
  ]

  static async actionComplete(ids: string[]) {
    for (const id of ids) {
      const m: any = await (this as any).findById(id)
      if (!m || m.state === 'completed') continue
      await (this as any).update(id, { state: 'completed', completedAt: new Date() })
      eventBus.emit('project:milestone_completed', { id, ...m })
    }
    return { effect: 'reload' as const, message: `${ids.length} milestone(s) completed`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'cancelled' })
    return { effect: 'reload' as const, message: `${ids.length} milestone(s) cancelled`, type: 'warning' as const }
  }
}
