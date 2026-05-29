import { BaseModel, Model } from '@buildlish/core'

/**
 * Job Position — the *role* (Senior Backend Engineer), not the *person*.
 * One position can have multiple budgeted head-count slots and be filled
 * by 0..N employees. Recruitment listings reference this.
 */
@Model({
  tableName: 'hr_job_positions',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class JobPosition extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    title: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },
    requirements: { type: 'text' },
    responsibilities: { type: 'text' },

    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    reportsToPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },

    employmentType: {
      type: 'enum',
      enumName: 'hr_position_employment_type_enum',
      enum: ['full_time', 'part_time', 'contract', 'intern', 'temporary', 'freelance'],
      default: 'full_time',
    },
    workMode: {
      type: 'enum',
      enumName: 'hr_position_work_mode_enum',
      enum: ['on_site', 'remote', 'hybrid'],
      default: 'on_site',
    },
    seniorityLevel: { type: 'string', length: 60 },                        // 'junior' | 'mid' | 'senior' | 'staff' | 'principal'

    // Compensation band (used by payroll and recruitment offers)
    salaryMin: { type: 'decimal', precision: 18, scale: 2 },
    salaryMax: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    // Head-count plan
    targetHeadcount: { type: 'integer', default: 1 },
    currentHeadcount: { type: 'integer', default: 0 },                     // refreshed by hooks when employees are hired/terminated

    state: {
      type: 'enum',
      enumName: 'hr_position_state_enum',
      enum: ['draft', 'open', 'closed', 'on_hold'],
      default: 'draft',
    },

    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['departmentId'] },
    { columns: ['state'] },
  ]
}
