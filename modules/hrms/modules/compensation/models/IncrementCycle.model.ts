import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Increment cycle — a planning campaign in which HR distributes a
 * compensation budget across the org. Carries the budget pool, the
 * dates, the policy guardrails (cap/floor by performance bucket) and
 * the rollup of proposed vs approved spend.
 */
@Model({
  tableName: 'hr_increment_cycles',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class IncrementCycle extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    cycleType: {
      type: 'enum',
      enumName: 'hr_increment_cycle_type_enum',
      enum: ['annual', 'mid_year', 'quarterly', 'off_cycle', 'market_adjustment', 'promotion_round'],
      default: 'annual',
    },

    performanceCycleId: { type: 'uuid', reference: { table: 'hr_performance_cycles', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    ownerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    proposalsDueDate: { type: 'date' },
    approvalsDueDate: { type: 'date' },
    communicationDate: { type: 'date' },
    effectiveDate: { type: 'date', required: true },

    currencyCode: { type: 'string', length: 10 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    budgetTotal: { type: 'decimal', precision: 18, scale: 2 },
    budgetPercentOfPayroll: { type: 'decimal', precision: 5, scale: 2 },
    bonusPool: { type: 'decimal', precision: 18, scale: 2 },
    equityPool: { type: 'decimal', precision: 18, scale: 2 },

    capPercent: { type: 'decimal', precision: 5, scale: 2 },
    floorPercent: { type: 'decimal', precision: 5, scale: 2 },
    bucketCaps: { type: 'jsonb' },
    eligibilityRule: { type: 'text' },

    proposalCount: { type: 'integer', default: 0 },
    approvedCount: { type: 'integer', default: 0 },
    proposedSpend: { type: 'decimal', precision: 18, scale: 2, default: '0' },
    approvedSpend: { type: 'decimal', precision: 18, scale: 2, default: '0' },

    state: {
      type: 'enum',
      enumName: 'hr_increment_cycle_state_enum',
      enum: ['draft', 'open_for_proposals', 'in_approval', 'communicated', 'effective', 'closed', 'cancelled'],
      default: 'draft',
      required: true,
    },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['state'] },
    { columns: ['effectiveDate'] },
  ]

  static async actionOpen(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state !== 'draft') continue
      await (this as any).update(id, { state: 'open_for_proposals' })
      eventBus.emit('increment_cycle:opened', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} cycle(s) opened for proposals`, type: 'info' as const }
  }

  static async actionClose(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state === 'closed') continue
      await (this as any).update(id, { state: 'closed' })
      eventBus.emit('increment_cycle:closed', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} cycle(s) closed`, type: 'success' as const }
  }
}
