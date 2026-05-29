import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Bonus — a one-time monetary award independent of the regular
 * compensation revision flow. Kept separate from salary revisions so
 * the comp report can pivot recurring vs spot-cash without unioning
 * different shapes.
 */
@Model({
  tableName: 'hr_bonuses',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Bonus extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    managerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    cycleId: { type: 'uuid', reference: { table: 'hr_increment_cycles', field: 'id', onDelete: 'SET NULL' } },
    appraisalId: { type: 'uuid', reference: { table: 'hr_appraisals', field: 'id', onDelete: 'SET NULL' } },

    bonusType: {
      type: 'enum',
      enumName: 'hr_bonus_type_enum',
      enum: ['performance', 'spot', 'signing', 'referral', 'retention', 'project_completion', 'sales_commission', 'profit_share', 'milestone', 'festive', 'other'],
      default: 'performance',
    },
    name: { type: 'string', length: 200 },
    reason: { type: 'text' },

    targetAmount: { type: 'decimal', precision: 18, scale: 2 },
    proposedAmount: { type: 'decimal', precision: 18, scale: 2 },
    approvedAmount: { type: 'decimal', precision: 18, scale: 2 },
    paidAmount: { type: 'decimal', precision: 18, scale: 2 },

    currencyCode: { type: 'string', length: 10 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    achievementPercent: { type: 'decimal', precision: 6, scale: 2 },
    multiplier: { type: 'decimal', precision: 6, scale: 4 },

    awardedDate: { type: 'date' },
    payoutDate: { type: 'date' },
    payrollRunId: { type: 'uuid', reference: { table: 'hr_payroll_runs', field: 'id', onDelete: 'SET NULL' } },

    approvedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    approvedAt: { type: 'datetime' },

    clawbackEligible: { type: 'boolean', default: false },
    clawbackUntil: { type: 'date' },
    clawbackTriggered: { type: 'boolean', default: false },
    clawbackReason: { type: 'string', length: 300 },

    state: {
      type: 'enum',
      enumName: 'hr_bonus_state_enum',
      enum: ['draft', 'pending_approval', 'approved', 'scheduled', 'paid', 'cancelled', 'clawed_back'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
  }

  static indexes = [
    { columns: ['employeeId'] },
    { columns: ['cycleId'] },
    { columns: ['bonusType'] },
    { columns: ['state'] },
    { columns: ['payoutDate'] },
  ]

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const b: any = await (this as any).findById(id)
      if (!b || b.state !== 'pending_approval') continue
      await (this as any).update(id, { state: 'approved', approvedAt: new Date() })
      eventBus.emit('bonus:approved', { id, ...b })
    }
    return { effect: 'reload' as const, message: `${ids.length} bonus(es) approved`, type: 'success' as const }
  }

  static async actionMarkPaid(ids: string[]) {
    for (const id of ids) {
      const b: any = await (this as any).findById(id)
      if (!b || b.state === 'paid') continue
      await (this as any).update(id, { state: 'paid', paidAmount: b.approvedAmount, payoutDate: b.payoutDate || new Date() })
      eventBus.emit('bonus:paid', { id, ...b })
    }
    return { effect: 'reload' as const, message: `${ids.length} bonus(es) marked paid`, type: 'success' as const }
  }
}
