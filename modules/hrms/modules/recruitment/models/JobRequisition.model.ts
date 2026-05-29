import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Job requisition — formal request to OPEN a role for hiring.
 * Distinct from `hr_job_openings` (the public-facing posting) — a
 * requisition is approved internally first, then converts to one or
 * more job openings.
 *
 * Carries the headcount budget link (`staffingPlanId`), the business
 * justification (replacement vs new vs growth), the approval chain
 * timestamps, and the comp range proposed before any candidate is
 * sourced.
 */
@Model({
  tableName: 'hr_job_requisitions',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class JobRequisition extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    title: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    jobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    payGradeId: { type: 'uuid', reference: { table: 'hr_pay_grades', field: 'id', onDelete: 'SET NULL' } },
    hiringManagerId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    recruiterId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    hrBusinessPartnerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    staffingPlanId: { type: 'uuid', reference: { table: 'hr_staffing_plans', field: 'id', onDelete: 'SET NULL' } },
    staffingPlanDetailId: { type: 'uuid', reference: { table: 'hr_staffing_plan_details', field: 'id', onDelete: 'SET NULL' } },

    requisitionKind: {
      type: 'enum',
      enumName: 'hr_job_req_kind_enum',
      enum: ['replacement', 'new_position', 'growth', 'backfill', 'contractor_to_fte', 'internal_only', 'restructuring', 'urgent_business_critical'],
      default: 'replacement',
    },
    headcount: { type: 'integer', default: 1 },
    replacingEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    businessJustification: { type: 'text' },
    impactIfUnfilled: { type: 'text' },

    employmentType: {
      type: 'enum',
      enumName: 'hr_job_req_employment_type_enum',
      enum: ['full_time', 'part_time', 'contract', 'intern', 'temporary', 'freelance'],
      default: 'full_time',
    },
    workMode: {
      type: 'enum',
      enumName: 'hr_job_req_work_mode_enum',
      enum: ['on_site', 'remote', 'hybrid'],
      default: 'on_site',
    },
    locationCity: { type: 'string', length: 100 },
    locationCountry: { type: 'string', length: 100 },
    targetStartDate: { type: 'date' },
    urgency: {
      type: 'enum',
      enumName: 'hr_job_req_urgency_enum',
      enum: ['standard', 'high', 'critical_business_need'],
      default: 'standard',
    },

    salaryMin: { type: 'decimal', precision: 18, scale: 2 },
    salaryMid: { type: 'decimal', precision: 18, scale: 2 },
    salaryMax: { type: 'decimal', precision: 18, scale: 2 },
    targetVariablePercent: { type: 'decimal', precision: 5, scale: 2 },
    signOnBonusBudget: { type: 'decimal', precision: 18, scale: 2 },
    equityBudget: { type: 'decimal', precision: 18, scale: 2 },
    relocationBudget: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    annualisedFullCost: { type: 'decimal', precision: 18, scale: 2 },

    requiredCompetencyCodes: { type: 'jsonb' },
    requiredCertifications: { type: 'jsonb' },
    seniorityLevel: {
      type: 'enum',
      enumName: 'hr_job_req_seniority_enum',
      enum: ['intern', 'entry', 'mid', 'senior', 'staff', 'principal', 'director', 'vp', 'c_level', 'other'],
    },
    yearsExperienceMin: { type: 'integer' },
    yearsExperienceMax: { type: 'integer' },

    managerSubmittedAt: { type: 'datetime' },
    skipApprovedAt: { type: 'datetime' },
    hrApprovedAt: { type: 'datetime' },
    financeApprovedAt: { type: 'datetime' },
    executiveApprovedAt: { type: 'datetime' },
    rejectedReason: { type: 'text' },

    publishedJobOpeningIds: { type: 'jsonb' },
    filledByApplicantId: { type: 'uuid', reference: { table: 'hr_applicants', field: 'id', onDelete: 'SET NULL' } },
    filledAt: { type: 'datetime' },
    closedReason: { type: 'string', length: 300 },

    state: {
      type: 'enum',
      enumName: 'hr_job_req_state_enum',
      enum: ['draft', 'pending_approval', 'skip_approved', 'hr_approved', 'finance_approved', 'approved', 'open', 'in_recruitment', 'offer_extended', 'filled', 'on_hold', 'rejected', 'cancelled', 'expired'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['hiringManagerId', 'state'] },
    { columns: ['departmentId'] },
    { columns: ['staffingPlanId'] },
    { columns: ['state'] },
  ]

  static async actionSubmit(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state !== 'draft') continue
      await (this as any).update(id, { state: 'pending_approval', managerSubmittedAt: new Date() })
      eventBus.emit('job_requisition:submitted', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} requisition(s) submitted`, type: 'info' as const }
  }

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r) continue
      const next: Record<string, string> = {
        pending_approval: 'skip_approved',
        skip_approved: 'hr_approved',
        hr_approved: 'finance_approved',
        finance_approved: 'approved',
      }
      if (!next[r.state]) continue
      await (this as any).update(id, { state: next[r.state] })
      eventBus.emit('job_requisition:approval_step', { id, from: r.state, to: next[r.state] })
    }
    return { effect: 'reload' as const, message: `${ids.length} requisition(s) advanced`, type: 'success' as const }
  }

  static async actionMarkFilled(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'filled') continue
      await (this as any).update(id, { state: 'filled', filledAt: new Date() })
      eventBus.emit('job_requisition:filled', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} requisition(s) filled`, type: 'success' as const }
  }
}
