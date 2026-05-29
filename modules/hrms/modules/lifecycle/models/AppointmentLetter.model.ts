import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Appointment letter — the formal artifact issued at hire, promotion,
 * transfer, contract renewal, increment or any other major lifecycle
 * change. Distinct from `EmploymentContract` (the running agreement)
 * and from the polymorphic `HrDocument` (the file vault) — this is the
 * formal letter with merge-rendered body, e-sign tracking, and
 * acknowledgement audit trail.
 *
 * On `actionIssue`, also creates the matching `HrDocument` so it
 * appears in the employee's document vault.
 */
@Model({
  tableName: 'hr_appointment_letters',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class AppointmentLetter extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    letterTitle: { type: 'string', length: 300 },

    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    applicantId: { type: 'uuid', reference: { table: 'hr_applicants', field: 'id', onDelete: 'SET NULL' } },

    letterType: {
      type: 'enum',
      enumName: 'hr_appointment_letter_type_enum',
      enum: ['offer', 'appointment', 'confirmation', 'promotion', 'transfer', 'increment', 'extension', 'role_change', 'warning', 'experience', 'relieving', 'experience_certificate', 'custom'],
      required: true,
    },
    documentTemplateId: { type: 'uuid', reference: { table: 'hr_document_templates', field: 'id', onDelete: 'SET NULL' } },

    issueDate: { type: 'date' },
    effectiveDate: { type: 'date' },
    deadlineToAccept: { type: 'date' },

    body: { type: 'text' },
    mergeData: { type: 'jsonb' },
    language: { type: 'string', length: 10, default: 'en_US' },
    coverLetterUrl: { type: 'string', length: 500 },
    letterPdfUrl: { type: 'string', length: 500 },

    promotionId: { type: 'uuid', reference: { table: 'hr_employee_promotions', field: 'id', onDelete: 'SET NULL' } },
    transferId: { type: 'uuid', reference: { table: 'hr_employee_transfers', field: 'id', onDelete: 'SET NULL' } },
    contractId: { type: 'uuid', reference: { table: 'hr_employment_contracts', field: 'id', onDelete: 'SET NULL' } },
    salaryRevisionId: { type: 'uuid', reference: { table: 'hr_salary_revisions', field: 'id', onDelete: 'SET NULL' } },

    annualCtc: { type: 'decimal', precision: 18, scale: 2 },
    monthlyBase: { type: 'decimal', precision: 18, scale: 2 },
    signOnBonus: { type: 'decimal', precision: 18, scale: 2 },
    relocationAllowance: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },
    targetJoiningDate: { type: 'date' },
    probationMonths: { type: 'integer' },
    noticePeriodDays: { type: 'integer' },
    benefitsSummary: { type: 'text' },

    requiresEsign: { type: 'boolean', default: true },
    esignProvider: {
      type: 'enum',
      enumName: 'hr_appointment_letter_esign_enum',
      enum: ['none', 'docusign', 'dropbox_sign', 'adobe', 'native', 'manual_paper'],
      default: 'native',
    },
    esignReference: { type: 'string', length: 200 },
    esignedAt: { type: 'datetime' },
    esignAuditUrl: { type: 'string', length: 500 },

    employeeAcceptedAt: { type: 'datetime' },
    employeeDeclinedAt: { type: 'datetime' },
    declineReason: { type: 'text' },
    counterOfferRequested: { type: 'boolean', default: false },
    counterOfferDetails: { type: 'text' },

    documentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },
    issuedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    state: {
      type: 'enum',
      enumName: 'hr_appointment_letter_state_enum',
      enum: ['draft', 'pending_approval', 'approved', 'issued', 'awaiting_signature', 'signed', 'accepted', 'declined', 'expired', 'revoked', 'cancelled'],
      default: 'draft',
      required: true,
    },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId'] },
    { columns: ['applicantId'] },
    { columns: ['letterType'] },
    { columns: ['state'] },
    { columns: ['issueDate'] },
  ]

  static async actionIssue(ids: string[]) {
    for (const id of ids) {
      const l: any = await (this as any).findById(id)
      if (!l || !['draft', 'approved'].includes(l.state)) continue
      await (this as any).update(id, {
        state: l.requiresEsign ? 'awaiting_signature' : 'issued',
        issueDate: l.issueDate || new Date(),
      })
      eventBus.emit('appointment_letter:issued', { ...l, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} letter(s) issued`, type: 'info' as const }
  }

  static async actionAccept(ids: string[]) {
    for (const id of ids) {
      const l: any = await (this as any).findById(id)
      if (!l || ['accepted', 'declined', 'cancelled'].includes(l.state)) continue
      await (this as any).update(id, { state: 'accepted', employeeAcceptedAt: new Date() })
      eventBus.emit('appointment_letter:accepted', { ...l, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} letter(s) accepted`, type: 'success' as const }
  }

  static async actionDecline(ids: string[]) {
    for (const id of ids) {
      const l: any = await (this as any).findById(id)
      if (!l || ['accepted', 'declined', 'cancelled'].includes(l.state)) continue
      await (this as any).update(id, { state: 'declined', employeeDeclinedAt: new Date() })
      eventBus.emit('appointment_letter:declined', { ...l, id })
    }
    return { effect: 'reload' as const, message: `${ids.length} letter(s) declined`, type: 'warning' as const }
  }
}
