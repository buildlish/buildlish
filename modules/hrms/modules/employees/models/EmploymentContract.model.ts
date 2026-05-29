import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Employment Contract — the legal record of an employment relationship.
 * An employee can have many contracts over time (renewal, promotion,
 * department change). The *current* contract is the one with state=running.
 *
 * Salary structure for payroll is referenced here, not on Employee, so
 * historical payslips remain reproducible even after a salary change.
 */
@Model({
  tableName: 'hr_employment_contracts',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EmploymentContract extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },                 // CTR/2024/0001
    reference: { type: 'string', length: 100 },

    employeeId: {
      type: 'uuid', required: true,
      reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' },
    },
    jobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Contract type + dates
    contractType: {
      type: 'enum',
      enumName: 'hr_contract_type_enum',
      enum: ['permanent', 'fixed_term', 'probation', 'contract', 'intern', 'freelance'],
      default: 'permanent',
    },
    startDate: { type: 'date', required: true },
    endDate: { type: 'date' },                                             // null = open-ended
    probationEndDate: { type: 'date' },
    noticePeriodDays: { type: 'integer', default: 30 },

    // Working time
    workingHoursPerWeek: { type: 'decimal', precision: 5, scale: 2, default: '40' },
    workingDaysPerWeek: { type: 'integer', default: 5 },
    shiftId: { type: 'uuid', reference: { table: 'hr_shifts', field: 'id', onDelete: 'SET NULL' } },

    // Compensation
    wageType: {
      type: 'enum',
      enumName: 'hr_contract_wage_type_enum',
      enum: ['monthly', 'hourly', 'daily', 'annual', 'piece_rate'],
      default: 'monthly',
    },
    wageAmount: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    salaryStructureId: { type: 'uuid', reference: { table: 'hr_salary_structures', field: 'id', onDelete: 'SET NULL' } },

    // Time-off entitlement (annual)
    annualLeaveDays: { type: 'decimal', precision: 6, scale: 2, default: '21' },
    sickLeaveDays: { type: 'decimal', precision: 6, scale: 2, default: '14' },

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'hr_contract_state_enum',
      enum: ['draft', 'pending_signature', 'running', 'expired', 'terminated', 'cancelled'],
      default: 'draft',
      required: true,
    },
    signedAt: { type: 'datetime' },
    signedByEmployee: { type: 'boolean', default: false },
    signedByCompany: { type: 'boolean', default: false },

    // Documents
    documentUrl: { type: 'string', length: 500 },
    attachments: { type: 'jsonb' },                                        // [{ url, name, mime }]

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['employeeId'] },
    { columns: ['state'] },
    { columns: ['startDate'] },
    { columns: ['endDate'] },
  ]

  static async actionActivate(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state === 'running') continue
      await (this as any).update(id, { state: 'running' })
      eventBus.emit('contract:activated', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} contract(s) activated`, type: 'success' as const }
  }

  static async actionTerminate(ids: string[]) {
    for (const id of ids) {
      const c: any = await (this as any).findById(id)
      if (!c || c.state === 'terminated') continue
      await (this as any).update(id, { state: 'terminated' })
      eventBus.emit('contract:terminated', { id, ...c })
    }
    return { effect: 'reload' as const, message: `${ids.length} contract(s) terminated`, type: 'warning' as const }
  }
}
