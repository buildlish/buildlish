import { BaseModel, Model } from '@buildlish/core'

/**
 * FxHedgeLeg — one cash-flow side of a hedge. A simple forward has one
 * leg; a swap has two; a butterfly option strategy can have many. Each
 * leg has its own settlement date and own journal posting.
 */
@Model({
  tableName: 'acc_fx_hedge_legs',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class FxHedgeLeg extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    hedgeId: { type: 'uuid', required: true, reference: { table: 'acc_fx_hedges', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },

    legKind: {
      type: 'enum',
      enumName: 'acc_fx_hedge_leg_kind_enum',
      enum: ['near_leg', 'far_leg', 'premium', 'collateral', 'fixed_pay', 'floating_pay', 'settlement', 'amendment'],
      required: true,
      default: 'settlement',
    },

    valueDate: { type: 'date', required: true },
    payCurrencyCode: { type: 'string', length: 3 },
    payAmount: { type: 'decimal', precision: 24, scale: 6 },
    receiveCurrencyCode: { type: 'string', length: 3 },
    receiveAmount: { type: 'decimal', precision: 24, scale: 6 },
    legRate: { type: 'decimal', precision: 18, scale: 8 },

    state: {
      type: 'enum',
      enumName: 'acc_fx_hedge_leg_state_enum',
      enum: ['scheduled', 'in_flight', 'settled', 'failed', 'cancelled'],
      required: true,
      default: 'scheduled',
    },
    settledAt: { type: 'datetime' },

    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    bankStatementLineId: { type: 'uuid', reference: { table: 'acc_bank_statement_lines', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'string', length: 300 },
  }

  static indexes = [
    { columns: ['hedgeId', 'sequence'] },
    { columns: ['valueDate', 'state'] },
    { columns: ['state'] },
  ]
}
