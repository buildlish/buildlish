import { BaseModel, Model } from '@buildlish/core'

/**
 * Payout — money the provider sent to our bank (or a marketplace
 * payout we issued to a sub-merchant). Reconciles a batch of
 * PaymentSessions into a settlement deposit.
 *
 * For each Payout:
 *   - `lines` jsonb summarises the sessions contributing to the net
 *     amount (one line per session id with amount + fees).
 *   - On `state='paid'` the engine posts: Dr Bank / Cr Clearing for
 *     net, Cr Fees expense (already booked at capture time? depends on
 *     processor config).
 */
@Model({
  tableName: 'acc_payouts',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Payout extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // PYT-2026-00001
    processorAccountId: { type: 'uuid', required: true, reference: { table: 'acc_processor_accounts', field: 'id', onDelete: 'RESTRICT' } },
    providerPayoutId: { type: 'string', length: 200 },

    payoutKind: {
      type: 'enum',
      enumName: 'acc_payout_kind_enum',
      enum: ['settlement_to_bank', 'marketplace_split', 'instant_payout', 'manual_payout', 'reserve_release', 'reverse'],
      required: true,
      default: 'settlement_to_bank',
    },

    currencyCode: { type: 'string', required: true, length: 3 },
    grossAmount: { type: 'decimal', precision: 24, scale: 6 },
    feesTotal: { type: 'decimal', precision: 24, scale: 6 },
    refundsTotal: { type: 'decimal', precision: 24, scale: 6 },
    chargebacksTotal: { type: 'decimal', precision: 24, scale: 6 },
    reserveHeldAmount: { type: 'decimal', precision: 24, scale: 6 },
    netAmount: { type: 'decimal', precision: 24, scale: 6, required: true },

    expectedArrivalDate: { type: 'date' },
    arrivedAt: { type: 'datetime' },

    state: {
      type: 'enum',
      enumName: 'acc_payout_state_enum',
      enum: ['scheduled', 'in_transit', 'paid', 'failed', 'cancelled', 'reversed'],
      required: true,
      default: 'scheduled',
    },
    failureCode: { type: 'string', length: 100 },
    failureMessage: { type: 'string', length: 1000 },

    // ─── Recipient (for marketplace splits) ────────────────────────
    destinationKind: {
      type: 'enum',
      enumName: 'acc_payout_destination_kind_enum',
      enum: ['merchant_bank', 'connected_account', 'wallet', 'card', 'manual'],
      default: 'merchant_bank',
    },
    destinationBankAccountId: { type: 'uuid', reference: { table: 'bank_accounts', field: 'id', onDelete: 'SET NULL' } },
    destinationPartnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    destinationProviderAccountId: { type: 'string', length: 200 },

    // ─── Composition ───────────────────────────────────────────────
    sessionCount: { type: 'integer', default: 0 },
    lines: { type: 'jsonb' },                                                    // [{sessionId, amount, feeAmount}]
    statementDescriptor: { type: 'string', length: 100 },

    // ─── Reconciliation ────────────────────────────────────────────
    bankStatementLineId: { type: 'uuid', reference: { table: 'acc_bank_statement_lines', field: 'id', onDelete: 'SET NULL' } },
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    isFullyReconciled: { type: 'boolean', default: false },

    notes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['providerPayoutId'] },
    { columns: ['processorAccountId', 'state'] },
    { columns: ['expectedArrivalDate'] },
    { columns: ['state'] },
  ]
}
