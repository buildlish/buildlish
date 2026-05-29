import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * HR document — a single artefact (passport scan, signed contract,
 * appraisal letter, certificate). Polymorphic: every HR record can be
 * a parent through `relatedTable` + `relatedId`, so the same vault
 * stores employee personal IDs, loan agreements, expense receipts,
 * appraisal letters and performance improvement plans without N
 * separate document tables.
 *
 * Hard-typed convenience columns: `employeeId`, `contractId`,
 * `appraisalId`, `loanAgreementId`, `expenseReportId` so existing
 * smart-button + FK-aware UI lights up without polymorphic joins.
 */
@Model({
  tableName: 'hr_documents',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class HrDocument extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    categoryId: { type: 'uuid', reference: { table: 'hr_document_categories', field: 'id', onDelete: 'SET NULL' } },
    templateId: { type: 'uuid', reference: { table: 'hr_document_templates', field: 'id', onDelete: 'SET NULL' } },

    documentType: {
      type: 'enum',
      enumName: 'hr_document_type_enum',
      enum: ['passport', 'national_id', 'visa', 'work_permit', 'driving_licence', 'birth_certificate', 'marriage_certificate', 'education_certificate', 'experience_letter', 'reference_letter', 'photo', 'medical', 'tax_form', 'bank_proof', 'address_proof', 'offer_letter', 'employment_contract', 'increment_letter', 'promotion_letter', 'warning_letter', 'nda', 'policy_acknowledgement', 'training_certificate', 'appraisal_letter', 'pip_letter', 'relieving_letter', 'experience_certificate', 'loan_agreement', 'expense_receipt', 'asset_handover', 'asset_return', 'other'],
      required: true,
    },

    relatedTable: { type: 'string', length: 100 },
    relatedId: { type: 'uuid' },
    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    contractId: { type: 'uuid', reference: { table: 'hr_employment_contracts', field: 'id', onDelete: 'SET NULL' } },
    appraisalId: { type: 'uuid', reference: { table: 'hr_appraisals', field: 'id', onDelete: 'SET NULL' } },
    loanAgreementId: { type: 'uuid', reference: { table: 'hr_loan_agreements', field: 'id', onDelete: 'SET NULL' } },
    expenseReportId: { type: 'uuid', reference: { table: 'hr_expense_reports', field: 'id', onDelete: 'SET NULL' } },
    salaryRevisionId: { type: 'uuid', reference: { table: 'hr_salary_revisions', field: 'id', onDelete: 'SET NULL' } },
    requestId: { type: 'uuid', reference: { table: 'hr_document_requests', field: 'id', onDelete: 'SET NULL' } },

    fileUrl: { type: 'string', length: 500 },
    fileName: { type: 'string', length: 300 },
    mimeType: { type: 'string', length: 100 },
    fileSizeBytes: { type: 'bigint' },
    fileHash: { type: 'string', length: 200 },
    pageCount: { type: 'integer' },
    pdfUrl: { type: 'string', length: 500 },
    previewUrl: { type: 'string', length: 500 },
    thumbnailUrl: { type: 'string', length: 500 },

    issueDate: { type: 'date' },
    effectiveDate: { type: 'date' },
    expiryDate: { type: 'date' },
    isStatutory: { type: 'boolean', default: false },
    isConfidential: { type: 'boolean', default: false },
    requiresAcknowledgement: { type: 'boolean', default: false },
    requiresEsign: { type: 'boolean', default: false },
    isSensitive: { type: 'boolean', default: false },

    issuingCountry: { type: 'string', length: 5 },
    issuingAuthority: { type: 'string', length: 200 },
    documentNumber: { type: 'string', length: 200 },

    esignProvider: {
      type: 'enum',
      enumName: 'hr_document_esign_provider_enum',
      enum: ['none', 'docusign', 'dropbox_sign', 'adobe', 'native', 'manual_paper'],
      default: 'none',
    },
    esignReference: { type: 'string', length: 200 },
    esignedAt: { type: 'datetime' },
    esignedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    esignAuditUrl: { type: 'string', length: 500 },

    expiryReminderDays: { type: 'integer', default: 30 },
    lastReminderSentAt: { type: 'datetime' },
    reminderCount: { type: 'integer', default: 0 },

    version: { type: 'integer', default: 1 },
    parentDocumentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },
    isLatestVersion: { type: 'boolean', default: true },

    visibility: {
      type: 'enum',
      enumName: 'hr_document_visibility_enum',
      enum: ['employee_only', 'employee_and_manager', 'hr_only', 'finance_only', 'legal_only', 'all_staff', 'restricted'],
      default: 'hr_only',
    },
    accessLog: { type: 'jsonb' },

    state: {
      type: 'enum',
      enumName: 'hr_document_state_enum',
      enum: ['draft', 'pending_review', 'active', 'pending_esign', 'esigned', 'expired', 'superseded', 'revoked', 'archived'],
      default: 'active',
      required: true,
    },
    tags: { type: 'jsonb' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId'] },
    { columns: ['relatedTable', 'relatedId'] },
    { columns: ['documentType'] },
    { columns: ['expiryDate'] },
    { columns: ['state'] },
    { columns: ['categoryId'] },
  ]

  static async actionMarkExpired(ids: string[]) {
    for (const id of ids) {
      const d: any = await (this as any).findById(id)
      if (!d || d.state === 'expired') continue
      await (this as any).update(id, { state: 'expired' })
      eventBus.emit('hr_document:expired', { id, ...d })
    }
    return { effect: 'reload' as const, message: `${ids.length} document(s) marked expired`, type: 'warning' as const }
  }

  static async actionRevoke(ids: string[]) {
    for (const id of ids) {
      const d: any = await (this as any).findById(id)
      if (!d || d.state === 'revoked') continue
      await (this as any).update(id, { state: 'revoked' })
      eventBus.emit('hr_document:revoked', { id, ...d })
    }
    return { effect: 'reload' as const, message: `${ids.length} document(s) revoked`, type: 'danger' as const }
  }
}
