import { BaseModel, Model } from '@buildlish/core'

/**
 * ContractorTimesheet — periodic hours submission by a contractor
 * (or their agency) against a specific ContractorAssignment. Feeds
 * `burnPercent` on the assignment and the invoice generation cycle.
 */
@Model({
  tableName: 'hr_contractor_timesheets',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'A contractor\'s hours submission for a period against an assignment.',
    module: 'hrms.contractors',
    nameField: 'code',
    summaryFields: ['code', 'contractorId', 'assignmentId', 'periodStart', 'totalHours', 'state'],
  },
})
export class ContractorTimesheet extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    contractorId: { type: 'uuid', required: true, reference: { table: 'hr_contractors', field: 'id', onDelete: 'CASCADE' } },
    assignmentId: { type: 'uuid', required: true, reference: { table: 'hr_contractor_assignments', field: 'id', onDelete: 'CASCADE' } },

    periodStart: { type: 'date', required: true },
    periodEnd: { type: 'date', required: true },
    totalHours: { type: 'decimal', precision: 8, scale: 2, default: 0 },
    billableHours: { type: 'decimal', precision: 8, scale: 2, default: 0 },
    hoursByDay: { type: 'jsonb', help: 'Array of {date, hours, description}.' },

    billingRate: { type: 'decimal', precision: 18, scale: 2 },
    billableAmount: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },

    submittedAt: { type: 'datetime' },
    approvedAt: { type: 'datetime' },
    approvedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    rejectedAt: { type: 'datetime' },
    rejectedReason: { type: 'text' },

    invoicedInvoiceId: { type: 'uuid', reference: { table: 'hr_contractor_invoices', field: 'id', onDelete: 'SET NULL' } },
    supportingDocumentIds: { type: 'jsonb' },

    aiAnomalyFlags: { type: 'jsonb' },

    state: {
      type: 'enum',
      enumName: 'hr_contractor_timesheet_state_enum',
      enum: ['draft', 'submitted', 'approved', 'rejected', 'invoiced', 'archived'],
      default: 'draft',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['contractorId', 'periodStart'] },
    { columns: ['assignmentId'] },
    { columns: ['state'] },
  ]
}
