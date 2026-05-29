import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Job offer — formal offer extended to an applicant. Distinct from
 * `Applicant.state='offer_extended'` because an offer is a structured
 * record with its own terms (line items in `hr_job_offer_terms`),
 * version history (counter-offers create new rows), and approval
 * trail (the recruiter's proposal vs final approved package).
 */
@Model({
  tableName: 'hr_job_offers',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class JobOffer extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    applicantId: { type: 'uuid', required: true, reference: { table: 'hr_applicants', field: 'id', onDelete: 'CASCADE' } },
    jobOpeningId: { type: 'uuid', reference: { table: 'hr_job_openings', field: 'id', onDelete: 'SET NULL' } },
    jobRequisitionId: { type: 'uuid', reference: { table: 'hr_job_requisitions', field: 'id', onDelete: 'SET NULL' } },
    hiringManagerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    recruiterId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    payGradeId: { type: 'uuid', reference: { table: 'hr_pay_grades', field: 'id', onDelete: 'SET NULL' } },
    jobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    version: { type: 'integer', default: 1 },
    parentOfferId: { type: 'uuid', reference: { table: 'hr_job_offers', field: 'id', onDelete: 'SET NULL' } },
    isCounterOffer: { type: 'boolean', default: false },
    counterOfferReason: { type: 'text' },

    offerKind: {
      type: 'enum',
      enumName: 'hr_job_offer_kind_enum',
      enum: ['standard', 'urgent', 'rehire', 'internal_transfer', 'rotational', 'contract_to_fte', 'fellowship', 'intern_to_fte'],
      default: 'standard',
    },
    employmentType: {
      type: 'enum',
      enumName: 'hr_job_offer_employment_type_enum',
      enum: ['full_time', 'part_time', 'contract', 'intern', 'temporary', 'freelance'],
      default: 'full_time',
    },
    workMode: {
      type: 'enum',
      enumName: 'hr_job_offer_work_mode_enum',
      enum: ['on_site', 'remote', 'hybrid'],
    },
    locationCity: { type: 'string', length: 100 },
    locationCountry: { type: 'string', length: 100 },

    proposedJoiningDate: { type: 'date' },
    actualJoiningDate: { type: 'date' },
    probationMonths: { type: 'integer' },
    noticePeriodDays: { type: 'integer' },
    contractDurationMonths: { type: 'integer' },

    annualBase: { type: 'decimal', precision: 18, scale: 2 },
    annualVariableTarget: { type: 'decimal', precision: 18, scale: 2 },
    annualBonusTarget: { type: 'decimal', precision: 18, scale: 2 },
    signOnBonus: { type: 'decimal', precision: 18, scale: 2 },
    relocationAllowance: { type: 'decimal', precision: 18, scale: 2 },
    equityGrantUnits: { type: 'decimal', precision: 18, scale: 4 },
    equityGrantValue: { type: 'decimal', precision: 18, scale: 2 },
    annualTotalCompensation: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    benefitsSummary: { type: 'text' },
    perksSummary: { type: 'text' },
    visaSponsorshipOffered: { type: 'boolean', default: false },
    visaType: { type: 'string', length: 100 },

    payEquityCheckId: { type: 'uuid', reference: { table: 'hr_pay_equity_checks', field: 'id', onDelete: 'SET NULL' } },
    payEquityFlagged: { type: 'boolean', default: false },

    managerApprovedAt: { type: 'datetime' },
    hrApprovedAt: { type: 'datetime' },
    financeApprovedAt: { type: 'datetime' },
    executiveApprovedAt: { type: 'datetime' },

    sentAt: { type: 'datetime' },
    expiresAt: { type: 'datetime' },
    candidateOpenedAt: { type: 'datetime' },
    candidateAcceptedAt: { type: 'datetime' },
    candidateDeclinedAt: { type: 'datetime' },
    candidateCounterAt: { type: 'datetime' },
    candidateNote: { type: 'text' },
    declineReason: { type: 'string', length: 300 },

    esignProvider: {
      type: 'enum',
      enumName: 'hr_job_offer_esign_enum',
      enum: ['none', 'docusign', 'dropbox_sign', 'adobe', 'native', 'manual_paper'],
      default: 'native',
    },
    esignReference: { type: 'string', length: 200 },
    esignedAt: { type: 'datetime' },
    esignAuditUrl: { type: 'string', length: 500 },
    offerLetterId: { type: 'uuid', reference: { table: 'hr_appointment_letters', field: 'id', onDelete: 'SET NULL' } },
    documentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },

    backgroundCheckRequired: { type: 'boolean', default: true },
    backgroundCheckCompletedAt: { type: 'datetime' },
    backgroundCheckOutcome: {
      type: 'enum',
      enumName: 'hr_job_offer_bg_check_outcome_enum',
      enum: ['pending', 'clear', 'minor_flag', 'major_flag', 'failed', 'waived', 'not_required'],
    },

    state: {
      type: 'enum',
      enumName: 'hr_job_offer_state_enum',
      enum: ['draft', 'pending_approval', 'approved', 'awaiting_pay_equity_check', 'ready_to_send', 'sent', 'awaiting_signature', 'signed', 'accepted', 'counter_offered', 'declined', 'withdrawn', 'expired', 'rescinded', 'joined', 'no_show', 'cancelled'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['applicantId', 'version'] },
    { columns: ['jobOpeningId'] },
    { columns: ['jobRequisitionId'] },
    { columns: ['state'] },
  ]

  static async actionSend(ids: string[]) {
    for (const id of ids) {
      const o: any = await (this as any).findById(id)
      if (!o || !['approved', 'ready_to_send'].includes(o.state)) continue
      await (this as any).update(id, { state: 'sent', sentAt: new Date() })
      eventBus.emit('job_offer:sent', { id, ...o })
    }
    return { effect: 'reload' as const, message: `${ids.length} offer(s) sent`, type: 'success' as const }
  }

  static async actionMarkAccepted(ids: string[]) {
    for (const id of ids) {
      const o: any = await (this as any).findById(id)
      if (!o || o.state === 'accepted') continue
      await (this as any).update(id, { state: 'accepted', candidateAcceptedAt: new Date() })
      eventBus.emit('job_offer:accepted', { id, ...o })
    }
    return { effect: 'reload' as const, message: `${ids.length} offer(s) accepted`, type: 'success' as const }
  }

  static async actionRescind(ids: string[]) {
    for (const id of ids) {
      const o: any = await (this as any).findById(id)
      if (!o || o.state === 'rescinded') continue
      await (this as any).update(id, { state: 'rescinded' })
      eventBus.emit('job_offer:rescinded', { id, ...o })
    }
    return { effect: 'reload' as const, message: `${ids.length} offer(s) rescinded`, type: 'danger' as const }
  }
}
