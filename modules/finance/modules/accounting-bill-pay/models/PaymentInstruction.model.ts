import { BaseModel, Model } from '@buildlish/core'

/**
 * PaymentInstruction — one line in a PaymentRun: "pay vendor X amount Y
 * to bank Z, allocating it against bills A, B, C".
 *
 * Each instruction can settle one or many bills (allocations are an
 * inline jsonb so a single SAR 90,000 transfer can clear three SAR
 * 30,000 invoices).
 */
@Model({
  tableName: 'acc_payment_instructions',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PaymentInstruction extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    runId: { type: 'uuid', required: true, reference: { table: 'acc_payment_runs', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },
    endToEndId: { type: 'string', length: 100 },                                // E2E id used in bank file

    // ─── Beneficiary ───────────────────────────────────────────────
    partnerId: { type: 'uuid', required: true, reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    partnerName: { type: 'string', length: 300 },                               // denorm
    destinationId: { type: 'uuid', required: true, reference: { table: 'acc_vendor_bank_relationships', field: 'id', onDelete: 'RESTRICT' } },
    iban: { type: 'string', length: 50 },                                       // denorm at instruction time (frozen)
    accountNumber: { type: 'string', length: 100 },
    swiftBic: { type: 'string', length: 20 },
    routingNumber: { type: 'string', length: 50 },

    // ─── Money ─────────────────────────────────────────────────────
    currencyCode: { type: 'string', required: true, length: 3 },
    amount: { type: 'decimal', precision: 24, scale: 6, required: true },
    fxRate: { type: 'decimal', precision: 18, scale: 8 },                       // when source ≠ destination currency
    sourceAmount: { type: 'decimal', precision: 24, scale: 6 },
    sourceCurrencyCode: { type: 'string', length: 3 },
    feeBornBy: {
      type: 'enum',
      enumName: 'acc_payment_instruction_fee_borne_by_enum',
      enum: ['payer', 'beneficiary', 'shared'],
      default: 'payer',
    },
    chargeBearer: {
      type: 'enum',
      enumName: 'acc_payment_instruction_charge_bearer_enum',
      enum: ['DEBT', 'CRED', 'SHAR', 'SLEV'],                                   // ISO 20022 charge bearer
      default: 'SHAR',
    },

    // ─── Description / regulatory ──────────────────────────────────
    remittanceInformation: { type: 'string', length: 500 },
    purposeCode: { type: 'string', length: 10 },                                // ISO 20022 purpose code
    regulatoryReportingCode: { type: 'string', length: 100 },
    countryOrigin: { type: 'string', length: 2 },

    // ─── Allocations ───────────────────────────────────────────────
    invoiceAllocations: { type: 'jsonb', required: true },
    /**
     * [{ invoiceId, invoiceCode, amount, discountTaken, withholdingApplied }, …]
     */

    // ─── Lifecycle ─────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_payment_instruction_state_enum',
      enum: ['draft', 'queued', 'in_file', 'dispatched', 'in_clearing', 'settled', 'returned', 'rejected', 'cancelled', 'partial_return'],
      required: true,
      default: 'draft',
    },
    settledAt: { type: 'datetime' },
    returnedAt: { type: 'datetime' },
    returnCode: { type: 'string', length: 50 },
    returnReason: { type: 'string', length: 500 },

    // ─── Linkage ───────────────────────────────────────────────────
    paymentId: { type: 'uuid', reference: { table: 'acc_payments', field: 'id', onDelete: 'SET NULL' } },
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    bankStatementLineId: { type: 'uuid', reference: { table: 'acc_bank_statement_lines', field: 'id', onDelete: 'SET NULL' } },
    bankFileExportId: { type: 'uuid', reference: { table: 'acc_bank_file_exports', field: 'id', onDelete: 'SET NULL' } },

    isOnHold: { type: 'boolean', default: false },
    holdReason: { type: 'string', length: 300 },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['runId', 'sequence'] },
    { columns: ['partnerId'] },
    { columns: ['destinationId'] },
    { columns: ['state'] },
    { columns: ['endToEndId'] },
  ]
}
