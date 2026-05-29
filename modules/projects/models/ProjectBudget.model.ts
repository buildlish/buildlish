import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Project Budget — formal budget with period + lines, separate from the
 * single `budgetAmount` headline on Project itself.
 *
 *   One budget per project per period (annual / quarterly / phase).
 *   Lines break it down by GL account or analytic category. Alerts fire
 *   when actual > threshold × planned.
 */
@Model({
  tableName: 'project_budgets',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectBudget extends BaseModel {
  static schema = {
    id:        { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    projectId: { type: 'uuid', required: true,
                 reference: { table: 'projects', field: 'id', onDelete: 'CASCADE' } },
    name:      { type: 'string', required: true, length: 200 },
    code:      { type: 'string', length: 60 },

    periodKind: {
      type: 'enum',
      enumName: 'project_budget_period_enum',
      enum: ['project_lifetime', 'annual', 'quarterly', 'monthly', 'phase'],
      default: 'project_lifetime',
      required: true,
    },
    periodStart: { type: 'date', required: true },
    periodEnd:   { type: 'date', required: true },

    plannedAmount: { type: 'decimal', precision: 18, scale: 4, required: true },
    actualAmount:  { type: 'decimal', precision: 18, scale: 4, default: '0', readonly: true },
    committedAmount:{ type: 'decimal', precision: 18, scale: 4, default: '0', readonly: true,
                      help: 'Approved POs + signed contracts not yet invoiced' },
    remainingAmount:{ type: 'decimal', precision: 18, scale: 4, default: '0', readonly: true },
    variancePercent:{ type: 'decimal', precision: 8, scale: 2, default: '0', readonly: true },

    currencyId:   { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    currencyCode: { type: 'string', length: 3 },

    state: {
      type: 'enum',
      enumName: 'project_budget_state_enum',
      enum: ['draft', 'approved', 'active', 'closed', 'cancelled'],
      default: 'draft',
      required: true,
    },
    approvedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    approvedAt:   { type: 'datetime' },

    // ── Alerts ──
    alertThresholdPercent: { type: 'decimal', precision: 5, scale: 2, default: '80',
                             help: 'Fire alert when actualAmount/plannedAmount >= this %' },
    isOverBudget: { type: 'boolean', default: false, readonly: true },
    alertedAt:    { type: 'datetime' },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['projectId', 'periodStart'] },
    { columns: ['state'] },
  ]

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'approved', approvedAt: new Date() })
      eventBus.emit('project:budget_approved', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} budget(s) approved`, type: 'success' as const }
  }

  static async actionActivate(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'active' })
    return { effect: 'reload' as const, message: `${ids.length} budget(s) activated`, type: 'success' as const }
  }

  static async actionClose(ids: string[]) {
    for (const id of ids) await (this as any).update(id, { state: 'closed' })
    return { effect: 'reload' as const, message: `${ids.length} budget(s) closed`, type: 'info' as const }
  }
}
