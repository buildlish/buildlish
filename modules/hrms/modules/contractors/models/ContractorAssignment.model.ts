import { BaseModel, Model } from '@buildlish/core'

/**
 * ContractorAssignment — one engagement (SOW) between our company
 * and a Contractor. Owns the scope, budget, milestones, hiring
 * manager, and burn tracking. When we speak of "the SOW", this is
 * the row.
 */
@Model({
  tableName: 'hr_contractor_assignments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'One SOW / engagement between the company and a contractor. Owns scope, budget, milestones.',
    module: 'hrms.contractors',
    nameField: 'code',
    summaryFields: ['code', 'contractorId', 'projectName', 'startDate', 'endDate', 'budgetAmount', 'state'],
  },
})
export class ContractorAssignment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    contractorId: { type: 'uuid', required: true, reference: { table: 'hr_contractors', field: 'id', onDelete: 'CASCADE' } },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    hiringManagerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    timesheetProjectId: { type: 'uuid', reference: { table: 'hr_timesheet_projects', field: 'id', onDelete: 'SET NULL' } },

    projectName: { type: 'string', length: 300 },
    scopeSummary: { type: 'text' },
    scopeDocumentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },
    engagementLetterDocumentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },
    poReference: { type: 'string', length: 100 },

    startDate: { type: 'date', required: true },
    endDate: { type: 'date' },
    isOpenEnded: { type: 'boolean', default: false },

    // Budget + billing
    budgetAmount: { type: 'decimal', precision: 18, scale: 2 },
    budgetHours: { type: 'decimal', precision: 10, scale: 2 },
    budgetCurrency: { type: 'string', length: 10 },
    committedAmount: { type: 'decimal', precision: 18, scale: 2, default: 0 },
    invoicedAmount: { type: 'decimal', precision: 18, scale: 2, default: 0 },
    paidAmount: { type: 'decimal', precision: 18, scale: 2, default: 0 },
    burnPercent: { type: 'decimal', precision: 5, scale: 2 },
    aiForecastCompleteBy: { type: 'date' },
    aiForecastFinalCost: { type: 'decimal', precision: 18, scale: 2 },
    aiOverrunRisk: { type: 'decimal', precision: 4, scale: 3 },

    // Rate
    billingRate: { type: 'decimal', precision: 18, scale: 2 },
    rateUnit: { type: 'string', length: 30 },
    marginPercent: { type: 'decimal', precision: 5, scale: 2 },

    // Compliance flags
    subjectToIr35: { type: 'boolean', default: false },
    ir35Determination: {
      type: 'enum',
      enumName: 'hr_contractor_ir35_determination_enum',
      enum: ['outside', 'inside', 'not_applicable', 'undetermined'],
    },
    sdsDocumentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },

    // Milestones
    milestones: { type: 'jsonb', help: 'Array of {name, dueDate, amount, status}.' },
    nextMilestoneDueOn: { type: 'date' },
    lastActivityAt: { type: 'datetime' },

    state: {
      type: 'enum',
      enumName: 'hr_contractor_assignment_state_enum',
      enum: ['draft', 'pending_signature', 'active', 'paused', 'nearing_completion', 'completed', 'terminated_early', 'archived'],
      default: 'draft',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['contractorId'] },
    { columns: ['hiringManagerEmployeeId'] },
    { columns: ['state'] },
    { columns: ['startDate', 'endDate'] },
  ]
}
