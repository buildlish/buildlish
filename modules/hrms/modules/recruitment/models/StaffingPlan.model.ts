import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Staffing plan — headcount + comp budget for a period. The parent
 * record carries the company / department / scope; the per-role
 * targets live in `hr_staffing_plan_details`. Job requisitions
 * reference back so HR can answer "are we requesting more headcount
 * than budgeted?" in a single join.
 */
@Model({
  tableName: 'hr_staffing_plans',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class StaffingPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    planPeriodKind: {
      type: 'enum',
      enumName: 'hr_staffing_plan_period_kind_enum',
      enum: ['annual', 'half_yearly', 'quarterly', 'multi_year', 'event_based', 'rolling'],
      default: 'annual',
    },
    fiscalYear: { type: 'string', length: 30 },
    periodStart: { type: 'date', required: true },
    periodEnd: { type: 'date', required: true },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    countryCode: { type: 'string', length: 5 },
    ownerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    openingHeadcount: { type: 'integer', default: 0 },
    netHiresPlanned: { type: 'integer', default: 0 },
    plannedAttrition: { type: 'integer', default: 0 },
    plannedHires: { type: 'integer', default: 0 },
    plannedTransfersIn: { type: 'integer', default: 0 },
    plannedTransfersOut: { type: 'integer', default: 0 },
    plannedPromotions: { type: 'integer', default: 0 },
    closingHeadcountTarget: { type: 'integer', default: 0 },

    plannedSpendBase: { type: 'decimal', precision: 18, scale: 2 },
    plannedSpendVariable: { type: 'decimal', precision: 18, scale: 2 },
    plannedSpendBenefits: { type: 'decimal', precision: 18, scale: 2 },
    plannedSpendTotal: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },

    requisitionsCreatedCount: { type: 'integer', default: 0 },
    requisitionsApprovedCount: { type: 'integer', default: 0 },
    hiresMadeCount: { type: 'integer', default: 0 },
    actualSpendToDate: { type: 'decimal', precision: 18, scale: 2, default: '0' },

    diversityTargets: { type: 'jsonb' },
    skillsTargets: { type: 'jsonb' },

    state: {
      type: 'enum',
      enumName: 'hr_staffing_plan_state_enum',
      enum: ['draft', 'submitted', 'approved', 'active', 'in_review', 'closed', 'cancelled'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['companyId', 'periodStart'] },
    { columns: ['departmentId'] },
    { columns: ['state'] },
  ]

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || p.state === 'approved') continue
      await (this as any).update(id, { state: 'approved' })
      eventBus.emit('staffing_plan:approved', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} plan(s) approved`, type: 'success' as const }
  }
}
