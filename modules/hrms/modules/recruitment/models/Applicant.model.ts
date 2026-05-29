import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Applicant — a candidate flowing through the recruitment pipeline.
 *
 * On `actionHire`, emits `applicant:hired` for downstream automations
 * to create the Employee + EmploymentContract records.
 */
@Model({
  tableName: 'hr_applicants',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Applicant extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Identity
    name: { type: 'string', required: true, length: 200 },                 // computed display: firstName + lastName
    firstName: { type: 'string', length: 100 },
    lastName: { type: 'string', length: 100 },
    email: { type: 'string', length: 200 },
    phone: { type: 'string', length: 50 },
    linkedinUrl: { type: 'string', length: 500 },
    portfolioUrl: { type: 'string', length: 500 },
    githubUrl: { type: 'string', length: 500 },
    photoUrl: { type: 'string', length: 500 },

    // Targeting
    jobOpeningId: { type: 'uuid', reference: { table: 'hr_job_openings', field: 'id', onDelete: 'SET NULL' } },
    jobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },

    // Pipeline
    stageId: { type: 'uuid', reference: { table: 'hr_recruitment_stages', field: 'id', onDelete: 'SET NULL' } },
    recruiterId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    hiringManagerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    referrerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    // Source attribution
    source: { type: 'string', length: 100 },                               // 'linkedin', 'website', 'referral', 'agency'
    sourceDetails: { type: 'string', length: 500 },
    utmSource: { type: 'string', length: 100 },
    utmMedium: { type: 'string', length: 100 },
    utmCampaign: { type: 'string', length: 200 },

    // Compensation expectations
    expectedSalary: { type: 'decimal', precision: 18, scale: 2 },
    currentSalary: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    noticePeriodDays: { type: 'integer' },
    availabilityDate: { type: 'date' },

    // Background
    yearsExperience: { type: 'decimal', precision: 5, scale: 1 },
    currentCompany: { type: 'string', length: 200 },
    currentTitle: { type: 'string', length: 200 },
    education: { type: 'text' },
    nationality: { type: 'string', length: 100 },

    // Documents
    resumeUrl: { type: 'string', length: 500 },
    coverLetterUrl: { type: 'string', length: 500 },
    attachments: { type: 'jsonb' },                                        // [{ url, name, mime }]

    // Scoring (filled by interviews + AI screen)
    overallScore: { type: 'integer' },                                     // 0..100
    aiMatchScore: { type: 'integer' },                                     // 0..100, filled by agent
    aiSummary: { type: 'text' },

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'hr_applicant_state_enum',
      enum: ['new', 'in_progress', 'offer_extended', 'offer_accepted', 'hired', 'rejected', 'withdrawn'],
      default: 'new',
      required: true,
    },
    rejectionReason: { type: 'string', length: 500 },
    rejectedAt: { type: 'datetime' },
    hiredAt: { type: 'datetime' },
    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    // Notes
    description: { type: 'text' },
    privateNotes: { type: 'text' },
    tags: { type: 'jsonb' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['email'] },
    { columns: ['jobOpeningId'] },
    { columns: ['stageId'] },
    { columns: ['state'] },
    { columns: ['recruiterId'] },
    { columns: ['referrerId'] },
  ]

  // ─── Workflow ────────────────────────────────────────────────────────

  static async actionMoveStage(ids: string[], _ctx: any, args: { stageId: string }) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a) continue
      await (this as any).update(id, { stageId: args.stageId })
      eventBus.emit('applicant:stage_changed', { id, ...a, stageId: args.stageId })
    }
    return { effect: 'reload' as const, message: `${ids.length} applicant(s) moved`, type: 'info' as const }
  }

  static async actionExtendOffer(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'hired') continue
      await (this as any).update(id, { state: 'offer_extended' })
      eventBus.emit('applicant:offer_extended', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} offer(s) extended`, type: 'info' as const }
  }

  static async actionAcceptOffer(ids: string[]) {
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'hired') continue
      await (this as any).update(id, { state: 'offer_accepted' })
      eventBus.emit('applicant:offer_accepted', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} offer(s) accepted`, type: 'success' as const }
  }

  static async actionHire(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'hired') continue
      await (this as any).update(id, { state: 'hired', hiredAt: now })
      eventBus.emit('applicant:hired', { id, ...a, hiredAt: now })
    }
    return { effect: 'reload' as const, message: `${ids.length} applicant(s) hired`, type: 'success' as const }
  }

  static async actionReject(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const a: any = await (this as any).findById(id)
      if (!a || a.state === 'rejected') continue
      await (this as any).update(id, { state: 'rejected', rejectedAt: now })
      eventBus.emit('applicant:rejected', { id, ...a })
    }
    return { effect: 'reload' as const, message: `${ids.length} applicant(s) rejected`, type: 'warning' as const }
  }
}
