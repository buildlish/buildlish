import { BaseModel, Model } from '@buildlish/core'

/**
 * TimesheetProject — a project or engagement time is logged against.
 * Can be internal (R&D, ops) or external (billable client work).
 * Anchors billing rate, cost centre, project budget, and the
 * "when is time on this project actually billable" rules.
 */
@Model({
  tableName: 'hr_timesheet_projects',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'A project (internal or client) that timesheet entries log against.',
    module: 'hrms.timesheets',
    nameField: 'name',
    summaryFields: ['code', 'name', 'clientName', 'projectKind', 'state'],
  },
})
export class TimesheetProject extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },
    projectKind: {
      type: 'enum',
      enumName: 'hr_timesheet_project_kind_enum',
      enum: ['billable_client', 'fixed_fee_client', 'internal_rnd', 'internal_ops', 'sales_marketing', 'admin_overhead', 'training', 'leave_holiday', 'other'],
      required: true,
    },
    clientName: { type: 'string', length: 300 },
    clientContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },
    projectManagerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    startDate: { type: 'date' },
    endDate: { type: 'date' },
    contractedHours: { type: 'decimal', precision: 10, scale: 2 },
    budgetAmount: { type: 'decimal', precision: 18, scale: 2 },
    budgetCurrency: { type: 'string', length: 10 },

    defaultBillingRate: { type: 'decimal', precision: 18, scale: 2 },
    defaultCostRate: { type: 'decimal', precision: 18, scale: 2 },
    rateCurrency: { type: 'string', length: 10 },
    isBillable: { type: 'boolean', default: false },

    glCostCentre: { type: 'string', length: 60 },
    glRevenueAccountCode: { type: 'string', length: 60 },
    glCostAccountCode: { type: 'string', length: 60 },

    requiresTaskLevel: { type: 'boolean', default: false },
    requiresDescription: { type: 'boolean', default: true },
    requiresPmApproval: { type: 'boolean', default: false },
    maxDailyHoursPerEmployee: { type: 'decimal', precision: 5, scale: 2 },
    tags: { type: 'jsonb' },
    color: { type: 'string', length: 20 },
    state: {
      type: 'enum',
      enumName: 'hr_timesheet_project_state_enum',
      enum: ['draft', 'active', 'on_hold', 'closed', 'archived'],
      default: 'active',
    },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['projectKind'] },
    { columns: ['state'] },
    { columns: ['clientContactId'] },
  ]
}
