import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * BenefitEnrollment — an employee's active enrollment in a specific
 * BenefitPlan for a period, with the dependents covered under this
 * enrollment. Costs are snapshotted at enrollment time so retroactive
 * carrier price changes don't quietly rewrite what was elected.
 */
@Model({
  tableName: 'hr_benefit_enrollments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Employee\'s active benefit-plan enrollment with dependents and cost snapshot.',
    module: 'hrms.benefits',
    nameField: 'code',
    summaryFields: ['code', 'employeeId', 'planId', 'coverageTier', 'coveredDependentCount', 'state'],
  },
})
export class BenefitEnrollment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    planId: { type: 'uuid', required: true, reference: { table: 'hr_benefit_plans', field: 'id', onDelete: 'RESTRICT' } },
    windowId: { type: 'uuid', reference: { table: 'hr_benefit_enrollment_windows', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },

    coverageTier: {
      type: 'enum',
      enumName: 'hr_benefit_enrollment_tier_enum',
      enum: ['employee_only', 'employee_spouse', 'employee_children', 'employee_family', 'employee_partner'],
      required: true,
    },
    coveredDependentIds: { type: 'jsonb', help: 'Array of hr_employee_dependents.id covered under this enrollment.' },
    coveredDependentCount: { type: 'integer', default: 0 },
    primaryCareProviderName: { type: 'string', length: 200 },
    primaryCareProviderReference: { type: 'string', length: 200 },
    beneficiariesPayload: { type: 'jsonb', help: 'Life/AD&D beneficiary designations.' },

    // Cost snapshot at enrollment
    employeeMonthlyCostSnapshot: { type: 'decimal', precision: 18, scale: 2 },
    employerMonthlyContributionSnapshot: { type: 'decimal', precision: 18, scale: 2 },
    currencyCodeSnapshot: { type: 'string', length: 10 },
    payrollDeductionSalaryComponentId: { type: 'uuid', reference: { table: 'hr_salary_components', field: 'id', onDelete: 'SET NULL' } },

    // Validity
    effectiveFrom: { type: 'date', required: true },
    effectiveTo: { type: 'date' },
    isCurrent: { type: 'boolean', default: true },
    enrolledAt: { type: 'datetime' },
    waivedAt: { type: 'datetime' },
    waivedReason: { type: 'text' },
    cancelledAt: { type: 'datetime' },
    cancelledReason: { type: 'text' },
    supersededByEnrollmentId: { type: 'uuid', reference: { table: 'hr_benefit_enrollments', field: 'id', onDelete: 'SET NULL' } },

    // Carrier tracking
    carrierMemberNumber: { type: 'string', length: 100 },
    carrierGroupNumber: { type: 'string', length: 100 },
    carrierPolicyNumber: { type: 'string', length: 100 },
    carrierConfirmationReceivedAt: { type: 'datetime' },
    idCardIssuedAt: { type: 'datetime' },
    idCardUrl: { type: 'string', length: 500 },

    // Employee self-service
    employeeAcknowledgedAt: { type: 'datetime' },
    employeeElectionSignatureUrl: { type: 'string', length: 500 },

    // AI provenance
    aiRecommendedPlanId: { type: 'uuid', reference: { table: 'hr_benefit_plans', field: 'id', onDelete: 'SET NULL' } },
    aiRecommendedConfidence: { type: 'decimal', precision: 4, scale: 3 },
    employeeAcceptedAiRecommendation: { type: 'boolean' },
    aiSuggestionId: { type: 'uuid', reference: { table: 'ai_suggestions', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_benefit_enrollment_state_enum',
      enum: ['draft', 'submitted', 'awaiting_approval', 'approved', 'active', 'waived', 'cancelled', 'terminated', 'archived'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId', 'planId', 'effectiveFrom'] },
    { columns: ['planId'] },
    { columns: ['state'] },
    { columns: ['windowId'] },
  ]

  static async actionActivate(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'active') continue
      await (this as any).update(id, { state: 'active', enrolledAt: r.enrolledAt || new Date() })
      eventBus.emit('benefit_enrollment:activated', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} enrollment(s) activated`, type: 'success' as const }
  }
  static async actionWaive(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r) continue
      await (this as any).update(id, { state: 'waived', waivedAt: new Date() })
      eventBus.emit('benefit_enrollment:waived', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} enrollment(s) waived`, type: 'info' as const }
  }
}
