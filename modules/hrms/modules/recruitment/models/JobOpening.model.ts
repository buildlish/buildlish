import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Job Opening — a publicly-visible, recruitable instance of a JobPosition.
 * One position can have many openings over time (re-opens, multiple slots).
 */
@Model({
  tableName: 'hr_job_openings',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class JobOpening extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },                 // 'Senior Backend Engineer — Riyadh'
    code: { type: 'string', required: true, length: 60, unique: true },    // JOB-2026-001
    slug: { type: 'string', length: 200 },                                 // for public URL
    description: { type: 'text' },
    requirements: { type: 'text' },
    responsibilities: { type: 'text' },
    benefits: { type: 'text' },

    jobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    recruiterId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    hiringManagerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    // Location
    locationCity: { type: 'string', length: 200 },
    locationCountry: { type: 'string', length: 100 },
    workMode: {
      type: 'enum',
      enumName: 'hr_opening_work_mode_enum',
      enum: ['on_site', 'remote', 'hybrid'],
      default: 'on_site',
    },
    employmentType: {
      type: 'enum',
      enumName: 'hr_opening_employment_type_enum',
      enum: ['full_time', 'part_time', 'contract', 'intern', 'temporary', 'freelance'],
      default: 'full_time',
    },

    // Compensation (optional public range)
    salaryMin: { type: 'decimal', precision: 18, scale: 2 },
    salaryMax: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    publishSalary: { type: 'boolean', default: false },

    // Capacity
    targetHires: { type: 'integer', default: 1 },
    currentHires: { type: 'integer', default: 0 },                         // refreshed on applicant hire
    applicantCount: { type: 'integer', default: 0 },                       // refreshed on applicant create

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'hr_opening_state_enum',
      enum: ['draft', 'published', 'on_hold', 'closed', 'cancelled'],
      default: 'draft',
      required: true,
    },
    publishedAt: { type: 'datetime' },
    closedAt: { type: 'datetime' },
    deadline: { type: 'date' },

    // Public listing
    publishToWebsite: { type: 'boolean', default: false },
    publicSlots: { type: 'jsonb' },                                        // ['linkedin', 'indeed', 'careers_page']

    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['jobPositionId'] },
    { columns: ['state'] },
    { columns: ['publishedAt'] },
  ]

  static async actionPublish(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const o: any = await (this as any).findById(id)
      if (!o || o.state === 'published') continue
      await (this as any).update(id, { state: 'published', publishedAt: now })
      eventBus.emit('job_opening:published', { id, ...o })
    }
    return { effect: 'reload' as const, message: `${ids.length} opening(s) published`, type: 'success' as const }
  }

  static async actionClose(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const o: any = await (this as any).findById(id)
      if (!o || o.state === 'closed') continue
      await (this as any).update(id, { state: 'closed', closedAt: now })
      eventBus.emit('job_opening:closed', { id, ...o })
    }
    return { effect: 'reload' as const, message: `${ids.length} opening(s) closed`, type: 'warning' as const }
  }
}
