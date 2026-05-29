import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Increment proposal — a manager's recommendation for one employee in
 * one increment cycle. Carries proposed base/bonus/equity, the
 * justification, and the full approval trail. Approval transitions
 * a sibling `hr_salary_revisions` row into effect.
 */
@Model({
  tableName: 'hr_increment_proposals',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class IncrementProposal extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    cycleId: { type: 'uuid', required: true, reference: { table: 'hr_increment_cycles', field: 'id', onDelete: 'CASCADE' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    managerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    skipManagerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    appraisalId: { type: 'uuid', reference: { table: 'hr_appraisals', field: 'id', onDelete: 'SET NULL' } },

    performanceBucket: {
      type: 'enum',
      enumName: 'hr_increment_proposal_perf_bucket_enum',
      enum: ['outstanding', 'exceeds', 'meets', 'partial', 'unsatisfactory', 'too_new', 'unrated'],
    },
    currentRating: { type: 'decimal', precision: 5, scale: 2 },

    currentBase: { type: 'decimal', precision: 18, scale: 2 },
    proposedBase: { type: 'decimal', precision: 18, scale: 2 },
    approvedBase: { type: 'decimal', precision: 18, scale: 2 },
    incrementAmount: { type: 'decimal', precision: 18, scale: 2 },
    incrementPercent: { type: 'decimal', precision: 6, scale: 2 },

    currentBonus: { type: 'decimal', precision: 18, scale: 2 },
    proposedBonus: { type: 'decimal', precision: 18, scale: 2 },
    approvedBonus: { type: 'decimal', precision: 18, scale: 2 },
    bonusPercent: { type: 'decimal', precision: 5, scale: 2 },

    proposedEquity: { type: 'decimal', precision: 18, scale: 2 },
    approvedEquity: { type: 'decimal', precision: 18, scale: 2 },
    equityType: {
      type: 'enum',
      enumName: 'hr_increment_proposal_equity_type_enum',
      enum: ['none', 'options', 'rsu', 'phantom', 'cash_equivalent'],
      default: 'none',
    },

    promotionRecommended: { type: 'boolean', default: false },
    promotionToPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    promotionToGradeId: { type: 'uuid', reference: { table: 'hr_pay_grades', field: 'id', onDelete: 'SET NULL' } },

    currencyCode: { type: 'string', length: 10 },
    currentBandPenetration: { type: 'decimal', precision: 6, scale: 2 },
    proposedBandPenetration: { type: 'decimal', precision: 6, scale: 2 },
    bandComparatio: { type: 'decimal', precision: 6, scale: 2 },

    justification: { type: 'text' },
    riskFlag: {
      type: 'enum',
      enumName: 'hr_increment_proposal_risk_enum',
      enum: ['none', 'attrition_risk', 'flight_risk', 'critical_skill', 'high_performer', 'compression', 'other'],
      default: 'none',
    },

    managerSubmittedAt: { type: 'datetime' },
    skipManagerApprovedAt: { type: 'datetime' },
    hrApprovedAt: { type: 'datetime' },
    finalApprovedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    communicatedAt: { type: 'datetime' },

    revisionId: { type: 'uuid', reference: { table: 'hr_salary_revisions', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_increment_proposal_state_enum',
      enum: ['draft', 'submitted', 'skip_approved', 'hr_approved', 'finalized', 'communicated', 'effective', 'rejected', 'cancelled'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
  }

  static indexes = [
    { columns: ['cycleId'] },
    { columns: ['employeeId'] },
    { columns: ['managerId'] },
    { columns: ['state'] },
    { columns: ['performanceBucket'] },
  ]

  static async actionSubmit(ids: string[]) {
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || p.state !== 'draft') continue
      await (this as any).update(id, { state: 'submitted', managerSubmittedAt: new Date() })
      eventBus.emit('increment_proposal:submitted', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} proposal(s) submitted`, type: 'info' as const }
  }

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || !['submitted', 'skip_approved'].includes(p.state)) continue
      await (this as any).update(id, { state: 'hr_approved', hrApprovedAt: new Date() })
      eventBus.emit('increment_proposal:approved', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} proposal(s) HR-approved`, type: 'success' as const }
  }

  static async actionReject(ids: string[]) {
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || ['rejected', 'cancelled', 'effective'].includes(p.state)) continue
      await (this as any).update(id, { state: 'rejected' })
      eventBus.emit('increment_proposal:rejected', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} proposal(s) rejected`, type: 'warning' as const }
  }
}
