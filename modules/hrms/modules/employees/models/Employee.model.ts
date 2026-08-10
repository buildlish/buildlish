import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Employee — the human in the system of record.
 *
 * Linked to:
 *   - `users`    (system login — optional; not every employee logs in)
 *   - `contacts` (the partner — payroll/expense reimbursements go here)
 *   - `hr_job_positions` (their role)
 *   - `hr_departments`   (their org placement)
 *
 * State machine:  draft → onboarding → active → on_leave → notice → terminated
 *                                                       ↘ retired
 */
@Model({
  tableName: 'hr_employees',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Employee extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Identity
    employeeCode: { type: 'string', required: true, length: 60, unique: true },   // EMP-0001
    firstName: { type: 'string', required: true, length: 100 },
    lastName: { type: 'string', length: 100 },
    middleName: { type: 'string', length: 100 },
    displayName: { type: 'string', length: 200 },
    preferredName: { type: 'string', length: 100 },

    // Linkage to other system records
    userId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    managerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    coachId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    jobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    jobTitle: { type: 'string', length: 200 },                            // free-text override of position title
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },

    // Contact
    workEmail: { type: 'string', length: 200 },
    personalEmail: { type: 'string', length: 200 },
    workPhone: { type: 'string', length: 50 },
    mobilePhone: { type: 'string', length: 50 },
    emergencyContactName: { type: 'string', length: 200 },
    emergencyContactPhone: { type: 'string', length: 50 },
    emergencyContactRelation: { type: 'string', length: 60 },

    // Avatar / personal
    avatarUrl: { type: 'string', length: 500 },
    gender: {
      type: 'enum',
      enumName: 'hr_employee_gender_enum',
      enum: ['male', 'female', 'other', 'prefer_not_say'],
    },
    maritalStatus: {
      type: 'enum',
      enumName: 'hr_employee_marital_status_enum',
      enum: ['single', 'married', 'divorced', 'widowed', 'other'],
    },
    birthDate: { type: 'date' },
    nationality: { type: 'string', length: 100 },
    nationalId: { type: 'string', length: 60 },                           // SSN / Iqama / Emirates ID
    passportNumber: { type: 'string', length: 60 },
    passportExpiry: { type: 'date' },

    // Address
    addressStreet: { type: 'string', length: 500 },
    addressCity: { type: 'string', length: 200 },
    addressState: { type: 'string', length: 200 },
    addressCountry: { type: 'string', length: 100 },
    addressPostalCode: { type: 'string', length: 30 },

    // Employment dates
    hireDate: { type: 'date' },
    probationEndDate: { type: 'date' },
    confirmationDate: { type: 'date' },
    terminationDate: { type: 'date' },
    terminationReason: { type: 'string', length: 200 },

    // Employment classification
    employmentType: {
      type: 'enum',
      enumName: 'hr_employee_employment_type_enum',
      enum: ['full_time', 'part_time', 'contract', 'intern', 'temporary', 'freelance'],
      default: 'full_time',
    },
    workMode: {
      type: 'enum',
      enumName: 'hr_employee_work_mode_enum',
      enum: ['on_site', 'remote', 'hybrid'],
      default: 'on_site',
    },

    // Lifecycle state
    state: {
      type: 'enum',
      enumName: 'hr_employee_state_enum',
      enum: ['draft', 'onboarding', 'active', 'on_leave', 'notice', 'terminated', 'retired'],
      default: 'draft',
      required: true,
    },

    // Aggregated read-only metrics (refreshed by hooks in other sub-modules)
    leaveBalanceDays: { type: 'decimal', precision: 8, scale: 2, default: '0' },
    totalLeaveDaysTaken: { type: 'decimal', precision: 8, scale: 2, default: '0' },
    lastAttendanceAt: { type: 'datetime' },

    // Free-form
    bio: { type: 'text' },
    notes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeCode'], unique: true },
    { columns: ['userId'] },
    { columns: ['departmentId'] },
    { columns: ['managerId'] },
    { columns: ['jobPositionId'] },
    { columns: ['branchId'] },
    { columns: ['branchId', 'state'] },
    { columns: ['state'] },
    { columns: ['workEmail'] },
  ]

  // ─── Workflow actions ────────────────────────────────────────────────

  static async actionStartOnboarding(ids: string[]) {
    for (const id of ids) {
      const e: any = await (this as any).findById(id)
      if (!e || e.state !== 'draft') continue
      await (this as any).update(id, { state: 'onboarding' })
      eventBus.emit('employee:onboarding_started', { id, ...e })
    }
    return { effect: 'reload' as const, message: `${ids.length} employee(s) onboarding`, type: 'info' as const }
  }

  static async actionActivate(ids: string[]) {
    for (const id of ids) {
      const e: any = await (this as any).findById(id)
      if (!e || !['draft', 'onboarding'].includes(e.state)) continue
      await (this as any).update(id, { state: 'active', confirmationDate: e.confirmationDate || new Date() })
      eventBus.emit('employee:activated', { id, ...e })
    }
    return { effect: 'reload' as const, message: `${ids.length} employee(s) activated`, type: 'success' as const }
  }

  static async actionGiveNotice(ids: string[]) {
    for (const id of ids) {
      const e: any = await (this as any).findById(id)
      if (!e || e.state === 'terminated') continue
      await (this as any).update(id, { state: 'notice' })
      eventBus.emit('employee:notice', { id, ...e })
    }
    return { effect: 'reload' as const, message: `${ids.length} employee(s) on notice`, type: 'warning' as const }
  }

  static async actionTerminate(ids: string[]) {
    for (const id of ids) {
      const e: any = await (this as any).findById(id)
      if (!e || e.state === 'terminated') continue
      await (this as any).update(id, { state: 'terminated', terminationDate: e.terminationDate || new Date() })
      eventBus.emit('employee:terminated', { id, ...e })
    }
    return { effect: 'reload' as const, message: `${ids.length} employee(s) terminated`, type: 'danger' as const }
  }
}
