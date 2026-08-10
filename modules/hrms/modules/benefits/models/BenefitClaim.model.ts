import { BaseModel, Model } from '@buildlish/core'

/**
 * BenefitClaim — a reimbursement or coverage claim submitted through
 * an active BenefitEnrollment. Some claims flow direct to the carrier
 * portal (we just log the reference); others come back to HR for
 * pre-approval or reimbursement (fully modelled here).
 */
@Model({
  tableName: 'hr_benefit_claims',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'A benefit claim linked to an active enrollment. Tracks claim status, amount, reimbursement.',
    module: 'hrms.benefits',
    nameField: 'code',
    summaryFields: ['code', 'employeeId', 'enrollmentId', 'claimKind', 'claimAmount', 'state'],
  },
})
export class BenefitClaim extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    enrollmentId: { type: 'uuid', required: true, reference: { table: 'hr_benefit_enrollments', field: 'id', onDelete: 'RESTRICT' } },
    dependentId: { type: 'uuid', reference: { table: 'hr_employee_dependents', field: 'id', onDelete: 'SET NULL' } },

    claimKind: {
      type: 'enum',
      enumName: 'hr_benefit_claim_kind_enum',
      enum: ['medical_consultation', 'medical_prescription', 'medical_hospitalisation', 'dental', 'vision', 'maternity', 'mental_health', 'physiotherapy', 'wellness_reimbursement', 'gym_membership', 'meal_voucher', 'commuter_transit', 'childcare_reimbursement', 'tuition_reimbursement', 'life_insurance_payout', 'disability_claim', 'accident_claim', 'travel_medical', 'other'],
      required: true,
    },
    incidentDate: { type: 'date' },
    submittedAt: { type: 'datetime' },
    diagnosisSummary: { type: 'string', length: 500 },
    treatmentSummary: { type: 'text' },
    providerName: { type: 'string', length: 300 },
    providerCountry: { type: 'string', length: 5 },
    providerInvoiceNumber: { type: 'string', length: 200 },

    claimAmount: { type: 'decimal', precision: 18, scale: 2 },
    approvedAmount: { type: 'decimal', precision: 18, scale: 2 },
    reimbursedAmount: { type: 'decimal', precision: 18, scale: 2 },
    outOfPocketAmount: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },

    // Carrier journey
    carrierClaimNumber: { type: 'string', length: 200 },
    submittedToCarrierAt: { type: 'datetime' },
    carrierResponseAt: { type: 'datetime' },
    carrierRejectionReason: { type: 'text' },

    // Documents
    receiptDocumentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },
    supportingDocumentIds: { type: 'jsonb' },

    // Reimbursement
    reimbursedThroughPayroll: { type: 'boolean', default: false },
    reimbursementPayrollRunId: { type: 'uuid', reference: { table: 'hr_payroll_runs', field: 'id', onDelete: 'SET NULL' } },
    reimbursementBankTransferReference: { type: 'string', length: 200 },
    reimbursedAt: { type: 'datetime' },

    // AI provenance (fraud / anomaly)
    aiAnomalyFlag: { type: 'boolean', default: false },
    aiAnomalyReason: { type: 'text' },
    aiSuggestionId: { type: 'uuid', reference: { table: 'ai_suggestions', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_benefit_claim_state_enum',
      enum: ['draft', 'submitted', 'under_review', 'approved', 'partially_approved', 'rejected', 'paid', 'appeal_open', 'closed', 'archived'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId'] },
    { columns: ['enrollmentId'] },
    { columns: ['state'] },
    { columns: ['claimKind'] },
    { columns: ['submittedAt'] },
  ]
}
