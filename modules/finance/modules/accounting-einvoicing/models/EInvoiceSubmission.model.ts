import { BaseModel, Model } from '@buildlish/core'

/**
 * EInvoiceSubmission — one envelope submitted to a tax authority for
 * a specific invoice. Records the XML/JSON payload, signing artifacts,
 * QR code, hash chain, authority response, and clearance state.
 *
 *   - One Invoice can have multiple Submissions (re-submits, credit
 *     notes, debit notes); the active one for any given invoice is
 *     `isCurrent=true`.
 *   - Hash chain: ZATCA-style invoice chaining is captured via
 *     `previousInvoiceHash` and `currentInvoiceHash`. Standards that
 *     don't need chaining leave them null.
 */
@Model({
  tableName: 'acc_einvoice_submissions',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EInvoiceSubmission extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },

    invoiceId: { type: 'uuid', required: true, reference: { table: 'acc_invoices', field: 'id', onDelete: 'CASCADE' } },
    certificateId: { type: 'uuid', reference: { table: 'acc_einvoice_certificates', field: 'id', onDelete: 'SET NULL' } },

    standard: {
      type: 'enum',
      enumName: 'acc_einvoice_standard_enum',
      enum: ['zatca', 'peppol', 'fatturapa', 'egypt_eta', 'india_irp', 'mexico_cfdi', 'malaysia_lhdn', 'singapore_inrev', 'eu_pdf_signed', 'custom'],
      required: true,
    },
    documentType: {
      type: 'enum',
      enumName: 'acc_einvoice_document_type_enum',
      enum: ['invoice', 'simplified_invoice', 'credit_note', 'debit_note', 'self_billed_invoice', 'export_invoice'],
      required: true,
      default: 'invoice',
    },

    // ─── Payload ────────────────────────────────────────────────────
    xmlPayload: { type: 'text' },                                                                // UBL / facturae / CFDI / etc.
    jsonPayload: { type: 'jsonb' },                                                              // for JSON-based standards
    signedXmlUrl: { type: 'string', length: 500 },                                               // object-store path of signed envelope
    pdfWithQrUrl: { type: 'string', length: 500 },

    // ─── Identifiers ────────────────────────────────────────────────
    submissionUuid: { type: 'string', length: 200 },                                              // we-generated
    authorityClearanceId: { type: 'string', length: 200 },                                        // returned by tax authority
    authorityRegistrationNumber: { type: 'string', length: 200 },

    // ─── Hash chain (ZATCA / KSA) ──────────────────────────────────
    previousInvoiceHash: { type: 'string', length: 200 },
    currentInvoiceHash: { type: 'string', length: 200 },
    counterValue: { type: 'integer' },                                                            // monotonic per certificate

    // ─── QR code ────────────────────────────────────────────────────
    qrPayloadBase64: { type: 'text' },
    qrImageUrl: { type: 'string', length: 500 },

    // ─── Lifecycle ──────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_einvoice_submission_state_enum',
      enum: ['draft', 'generated', 'signed', 'submitting', 'submitted', 'cleared', 'rejected', 'cancelled', 'corrected_by_credit_note', 'archived'],
      required: true,
      default: 'draft',
    },
    isCurrent: { type: 'boolean', default: true, required: true },                                // newest submission for this invoice
    submittedAt: { type: 'datetime' },
    clearedAt: { type: 'datetime' },
    rejectedAt: { type: 'datetime' },
    rejectionReason: { type: 'text' },

    authorityResponse: { type: 'jsonb' },                                                         // raw last response
    authorityWarnings: { type: 'jsonb' },                                                         // non-fatal warnings
    retryCount: { type: 'integer', default: 0 },
    nextRetryAt: { type: 'datetime' },

    submittedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    supersededBySubmissionId: { type: 'uuid', reference: { table: 'acc_einvoice_submissions', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['invoiceId', 'isCurrent'] },
    { columns: ['standard', 'state'] },
    { columns: ['submissionUuid'] },
    { columns: ['authorityClearanceId'] },
    { columns: ['nextRetryAt', 'state'] },
  ]
}
