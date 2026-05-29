import { BaseModel, Model } from '@buildlish/core'

/**
 * RevaluationLine — per-account-per-currency revaluation result.
 * Preserves the inputs that drove the gain/loss so a reviewer can
 * verify: "balance was 10,000 USD, old rate 3.75, new rate 3.78,
 * unrealized loss 300 SAR."
 */
@Model({
  tableName: 'acc_revaluation_lines',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class RevaluationLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    runId: { type: 'uuid', required: true, reference: { table: 'acc_revaluation_runs', field: 'id', onDelete: 'CASCADE' } },

    accountId: { type: 'uuid', required: true, reference: { table: 'acc_accounts', field: 'id', onDelete: 'RESTRICT' } },
    accountCode: { type: 'string', length: 50 },                                // denorm
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },

    foreignCurrencyCode: { type: 'string', length: 3, required: true },
    foreignBalance: { type: 'decimal', precision: 24, scale: 6, required: true },

    oldRate: { type: 'decimal', precision: 18, scale: 8 },
    newRate: { type: 'decimal', precision: 18, scale: 8, required: true },
    rateAsOfDate: { type: 'date', required: true },

    companyCurrencyCode: { type: 'string', length: 3, required: true },
    oldBookValue: { type: 'decimal', precision: 24, scale: 6 },
    newBookValue: { type: 'decimal', precision: 24, scale: 6, required: true },
    revaluationAmount: { type: 'decimal', precision: 24, scale: 6, required: true },         // signed: + gain, − loss
    direction: {
      type: 'enum',
      enumName: 'acc_revaluation_direction_enum',
      enum: ['gain', 'loss', 'zero'],
      required: true,
    },

    // ─── Posting ────────────────────────────────────────────────────
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    journalLineIds: { type: 'jsonb' },                                           // [JL ids written by this revaluation line]
    isPosted: { type: 'boolean', default: false },

    notes: { type: 'string', length: 300 },
  }

  static indexes = [
    { columns: ['runId'] },
    { columns: ['accountId', 'foreignCurrencyCode'] },
    { columns: ['direction'] },
    { columns: ['isPosted'] },
  ]
}
