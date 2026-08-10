import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * HR letter — the actual issued letter. State machine walks the
 * request → approve → generate → sign → issue → deliver → track
 * flow. Every letter carries its merge data snapshot so that
 * re-rendering the exact letter years later produces identical
 * output even if the template has since evolved.
 */
@Model({
  tableName: 'hr_hr_letters',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class HrLetter extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    referenceNumber: { type: 'string', length: 100 },
    verificationToken: { type: 'string', length: 100, unique: true },
    verificationUrl: { type: 'string', length: 500 },

    letterTypeId: { type: 'uuid', required: true, reference: { table: 'hr_hr_letter_types', field: 'id', onDelete: 'SET NULL' } },
    templateId: { type: 'uuid', reference: { table: 'hr_hr_letter_templates', field: 'id', onDelete: 'SET NULL' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // ─── Request ──────────────────────────────────────────────────
    requestedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    requestedAt: { type: 'datetime' },
    reason: { type: 'text' },
    urgency: {
      type: 'enum',
      enumName: 'hr_letter_urgency_enum',
      enum: ['normal', 'urgent', 'same_day', 'scheduled'],
      default: 'normal',
    },
    neededByDate: { type: 'date' },

    // ─── Addressing (per this letter, may override template) ──────
    addresseeKind: {
      type: 'enum',
      enumName: 'hr_letter_addressee_kind_enum',
      enum: ['to_whom_it_may_concern', 'bank', 'embassy', 'landlord', 'school_university', 'hospital', 'government_authority', 'immigration_office', 'consulate', 'insurance_provider', 'court', 'employer_new', 'client_partner', 'utility_provider', 'custom'],
    },
    addresseeName: { type: 'string', length: 300 },
    addresseeOrganization: { type: 'string', length: 300 },
    addresseeAddress: { type: 'text' },
    addresseeCountryCode: { type: 'string', length: 5 },
    addresseeCity: { type: 'string', length: 100 },
    addresseeReferenceNumber: { type: 'string', length: 100 },

    // ─── Language + variants ───────────────────────────────────────
    languageCode: { type: 'string', length: 10 },
    isBilingual: { type: 'boolean', default: false },
    secondaryLanguageCode: { type: 'string', length: 10 },

    // ─── Rendered content ─────────────────────────────────────────
    mergeDataSnapshot: { type: 'jsonb' },
    renderedSubject: { type: 'string', length: 300 },
    renderedBodyMarkdown: { type: 'text' },
    renderedBodyHtml: { type: 'text' },
    renderedBodyPlain: { type: 'text' },
    renderedAt: { type: 'datetime' },
    renderedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    // ─── Approvals + workflow ─────────────────────────────────────
    managerApprovedAt: { type: 'datetime' },
    managerApprovedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    hrApprovedAt: { type: 'datetime' },
    hrApprovedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    legalReviewedAt: { type: 'datetime' },
    legalReviewedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    directorApprovedAt: { type: 'datetime' },
    directorApprovedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    rejectedAt: { type: 'datetime' },
    rejectedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    rejectedReason: { type: 'text' },

    // ─── Signing ──────────────────────────────────────────────────
    signatoryEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    signatoryRole: { type: 'string', length: 200 },
    signedAt: { type: 'datetime' },
    signatureMethod: {
      type: 'enum',
      enumName: 'hr_letter_signature_method_enum',
      enum: ['pre_uploaded_image', 'esign_docusign', 'esign_dropbox_sign', 'esign_adobe', 'esign_native', 'wet_ink_scan', 'notarised'],
    },
    esignProviderReference: { type: 'string', length: 200 },
    esignAuditTrailUrl: { type: 'string', length: 500 },
    hasBranchStamp: { type: 'boolean', default: false },
    hasCompanySeal: { type: 'boolean', default: false },
    hasNotaryStamp: { type: 'boolean', default: false },

    // ─── Issue + delivery ─────────────────────────────────────────
    issueDate: { type: 'date' },
    issuedAt: { type: 'datetime' },
    letterNumber: { type: 'string', length: 100 },
    validFromDate: { type: 'date' },
    validUntilDate: { type: 'date' },
    isExpired: { type: 'boolean', default: false },
    isSuperseded: { type: 'boolean', default: false },
    supersededByLetterId: { type: 'uuid', reference: { table: 'hr_hr_letters', field: 'id', onDelete: 'SET NULL' } },
    revokedAt: { type: 'datetime' },
    revokeReason: { type: 'text' },

    deliveredAt: { type: 'datetime' },
    deliveryChannel: {
      type: 'enum',
      enumName: 'hr_letter_delivery_channel_enum',
      enum: ['downloaded_by_employee', 'email_to_employee', 'email_to_addressee', 'physical_pickup', 'physical_courier', 'physical_registered_mail', 'in_person_handover', 'employee_portal', 'sms_link'],
    },
    deliveryReference: { type: 'string', length: 300 },
    downloadedCount: { type: 'integer', default: 0 },
    viewedByAddresseeCount: { type: 'integer', default: 0 },
    verifiedByThirdPartyCount: { type: 'integer', default: 0 },
    lastVerifiedByThirdPartyAt: { type: 'datetime' },

    // ─── File + link ──────────────────────────────────────────────
    pdfUrl: { type: 'string', length: 500 },
    documentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },
    thumbnailUrl: { type: 'string', length: 500 },

    // ─── Fee ──────────────────────────────────────────────────────
    feeAmount: { type: 'decimal', precision: 18, scale: 2 },
    feeCurrencyCode: { type: 'string', length: 10 },
    feePaidAt: { type: 'datetime' },
    feePaymentReference: { type: 'string', length: 200 },

    // ─── Links to lifecycle events (opt) ─────────────────────────
    triggeringPromotionId: { type: 'uuid', reference: { table: 'hr_employee_promotions', field: 'id', onDelete: 'SET NULL' } },
    triggeringTransferId: { type: 'uuid', reference: { table: 'hr_employee_transfers', field: 'id', onDelete: 'SET NULL' } },
    triggeringSalaryRevisionId: { type: 'uuid', reference: { table: 'hr_salary_revisions', field: 'id', onDelete: 'SET NULL' } },
    triggeringLeaveRequestId: { type: 'uuid', reference: { table: 'hr_leave_requests', field: 'id', onDelete: 'SET NULL' } },
    triggeringGrievanceId: { type: 'uuid', reference: { table: 'hr_employee_grievances', field: 'id', onDelete: 'SET NULL' } },
    triggeringPipId: { type: 'uuid', reference: { table: 'hr_performance_improvement_plans', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_letter_state_enum',
      enum: ['draft', 'requested', 'pending_manager_approval', 'pending_hr_approval', 'pending_legal_review', 'pending_director_approval', 'approved', 'generating', 'generated', 'pending_signature', 'signed', 'issued', 'delivered', 'verified_by_addressee', 'expired', 'revoked', 'rejected', 'cancelled', 'archived'],
      default: 'requested',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['verificationToken'], unique: true },
    { columns: ['employeeId', 'letterTypeId'] },
    { columns: ['letterTypeId'] },
    { columns: ['state'] },
    { columns: ['issueDate'] },
    { columns: ['validUntilDate'] },
    { columns: ['branchId'] },
  ]

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const l: any = await (this as any).findById(id)
      if (!l || !['pending_manager_approval', 'pending_hr_approval', 'pending_legal_review', 'pending_director_approval', 'requested'].includes(l.state)) continue
      await (this as any).update(id, { state: 'approved' })
      eventBus.emit('hr_letter:approved', { id, ...l })
    }
    return { effect: 'reload' as const, message: `${ids.length} letter(s) approved`, type: 'success' as const }
  }

  static async actionIssue(ids: string[]) {
    for (const id of ids) {
      const l: any = await (this as any).findById(id)
      if (!l || l.state === 'issued') continue
      await (this as any).update(id, { state: 'issued', issuedAt: new Date(), issueDate: l.issueDate || new Date() })
      eventBus.emit('hr_letter:issued', { id, ...l })
    }
    return { effect: 'reload' as const, message: `${ids.length} letter(s) issued`, type: 'success' as const }
  }

  static async actionMarkDelivered(ids: string[]) {
    for (const id of ids) {
      const l: any = await (this as any).findById(id)
      if (!l || l.state === 'delivered') continue
      await (this as any).update(id, { state: 'delivered', deliveredAt: new Date() })
      eventBus.emit('hr_letter:delivered', { id, ...l })
    }
    return { effect: 'reload' as const, message: `${ids.length} letter(s) delivered`, type: 'info' as const }
  }

  static async actionRevoke(ids: string[]) {
    for (const id of ids) {
      const l: any = await (this as any).findById(id)
      if (!l || l.state === 'revoked') continue
      await (this as any).update(id, { state: 'revoked', revokedAt: new Date() })
      eventBus.emit('hr_letter:revoked', { id, ...l })
    }
    return { effect: 'reload' as const, message: `${ids.length} letter(s) revoked`, type: 'warning' as const }
  }
}
