import { BaseModel, Model } from '@buildlish/core'

/**
 * BankFileExport — a generated payment file ready for upload to the
 * bank's portal or for direct API transmission. One PaymentRun can
 * produce multiple files (e.g. one SEPA pain.001 + one SWIFT MT103 +
 * one cheque print run).
 *
 * The actual XML/CSV/MT/NACHA bytes live in object storage; this row
 * tracks metadata, hash, signing, transmission status, and the bank's
 * acknowledgement / rejection response.
 */
@Model({
  tableName: 'acc_bank_file_exports',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class BankFileExport extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    runId: { type: 'uuid', reference: { table: 'acc_payment_runs', field: 'id', onDelete: 'SET NULL' } },
    sourceBankAccountId: { type: 'uuid', reference: { table: 'bank_accounts', field: 'id', onDelete: 'SET NULL' } },

    fileFormat: {
      type: 'enum',
      enumName: 'acc_bank_file_format_enum',
      enum: [
        'sepa_pain_001',         // ISO 20022 EU credit transfer
        'sepa_pain_008',         // ISO 20022 EU direct debit
        'cbi_xml',               // Italian CBI
        'ach_nacha',             // US ACH file format
        'fed_wire',              // Fedwire format
        'bacs_std18',            // UK Bacs
        'eft_canada',
        'swift_mt103',           // single credit transfer
        'swift_mt101',           // request for credit transfer
        'mt940',                 // statement (for reference only)
        'mada_iso20022',         // KSA Mada
        'aba_australia',
        'csv_generic',
        'pdf_check_run',         // printed cheques
        'xml_proprietary',
        'json_api'
      ],
      required: true,
    },
    formatVersion: { type: 'string', length: 30 },                              // 'pain.001.001.09'

    // ─── Contents ──────────────────────────────────────────────────
    instructionCount: { type: 'integer', default: 0 },
    totalAmount: { type: 'decimal', precision: 24, scale: 6 },
    currencyCode: { type: 'string', length: 3 },
    fileName: { type: 'string', length: 200 },
    fileSize: { type: 'integer' },
    storagePath: { type: 'string', length: 1000 },
    checksumSha256: { type: 'string', length: 200 },
    messageId: { type: 'string', length: 100 },                                 // ISO 20022 MsgId

    // ─── Signing ───────────────────────────────────────────────────
    signedAt: { type: 'datetime' },
    signedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    signatureRef: { type: 'string', length: 200 },

    // ─── Transmission ──────────────────────────────────────────────
    transmissionChannel: {
      type: 'enum',
      enumName: 'acc_bank_file_transmission_channel_enum',
      enum: ['portal_upload_manual', 'host_to_host_sftp', 'swift_alliance', 'bank_api', 'email', 'printed', 'on_premise_hsm'],
      default: 'portal_upload_manual',
    },
    transmittedAt: { type: 'datetime' },
    transmittedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── Lifecycle ─────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_bank_file_export_state_enum',
      enum: ['draft', 'generating', 'generated', 'signed', 'dispatching', 'dispatched', 'acknowledged', 'partially_accepted', 'rejected', 'failed_validation', 'cancelled'],
      required: true,
      default: 'draft',
    },

    // ─── Bank response ─────────────────────────────────────────────
    bankAckId: { type: 'string', length: 200 },
    bankResponseAt: { type: 'datetime' },
    bankResponseStatus: {
      type: 'enum',
      enumName: 'acc_bank_file_bank_response_status_enum',
      enum: ['none', 'received', 'rejected_file', 'rejected_some', 'accepted_processing', 'fully_settled', 'partial_settled'],
      default: 'none',
    },
    bankResponsePayload: { type: 'jsonb' },                                     // pain.002 status report
    rejectedInstructionIds: { type: 'jsonb' },
    rejectionReasons: { type: 'jsonb' },

    notes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['runId'] },
    { columns: ['state'] },
    { columns: ['fileFormat', 'state'] },
    { columns: ['messageId'] },
  ]
}
