import { BaseModel, Model } from '@buildlish/core'

/**
 * FxHedge — a derivative contract (forward / swap / option / NDF) that
 * hedges a currency exposure. Captures both the trade economics and
 * the IFRS 9 / ASC 815 hedge accounting designation.
 *
 * One hedge can have multiple legs (e.g. cross-currency swap = 2 legs;
 * spread strategies have many).
 */
@Model({
  tableName: 'acc_fx_hedges',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class FxHedge extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    counterpartyId: { type: 'uuid', required: true, reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    externalTradeId: { type: 'string', length: 200 },                            // bank-side trade ticket

    instrumentKind: {
      type: 'enum',
      enumName: 'acc_fx_hedge_instrument_kind_enum',
      enum: ['fx_spot', 'fx_forward', 'fx_swap', 'fx_window_forward', 'fx_option_call', 'fx_option_put', 'fx_collar', 'fx_ndf', 'cross_currency_swap', 'rolling_forward', 'par_forward'],
      required: true,
    },

    tradeDate: { type: 'date', required: true },
    valueDate: { type: 'date' },
    maturityDate: { type: 'date', required: true },
    settlementKind: {
      type: 'enum',
      enumName: 'acc_fx_hedge_settlement_kind_enum',
      enum: ['delivery', 'cash_settled', 'net_settled', 'rolling'],
      default: 'delivery',
    },

    // ─── Direction (from our perspective) ──────────────────────────
    buyCurrencyCode: { type: 'string', length: 3 },
    buyNotional: { type: 'decimal', precision: 24, scale: 6 },
    sellCurrencyCode: { type: 'string', length: 3 },
    sellNotional: { type: 'decimal', precision: 24, scale: 6 },
    contractRate: { type: 'decimal', precision: 18, scale: 8 },
    forwardPoints: { type: 'decimal', precision: 18, scale: 8 },

    // ─── Option-specific ──────────────────────────────────────────
    strikeRate: { type: 'decimal', precision: 18, scale: 8 },
    premiumPaid: { type: 'decimal', precision: 24, scale: 6 },
    premiumCurrencyCode: { type: 'string', length: 3 },
    isExercised: { type: 'boolean', default: false },
    exercisedAt: { type: 'datetime' },

    // ─── Hedge accounting designation (IFRS 9 / ASC 815) ───────────
    hedgeDesignation: {
      type: 'enum',
      enumName: 'acc_fx_hedge_designation_enum',
      enum: ['not_designated', 'cash_flow', 'fair_value', 'net_investment'],
      default: 'not_designated',
    },
    hedgedItemDescription: { type: 'text' },
    hedgedItemModel: { type: 'string', length: 100 },                            // e.g. 'acc_invoices'
    hedgedItemIds: { type: 'jsonb' },
    hedgeRatio: { type: 'decimal', precision: 9, scale: 4 },
    effectivenessTestMethod: {
      type: 'enum',
      enumName: 'acc_fx_hedge_effectiveness_method_enum',
      enum: ['none', 'critical_terms_match', 'dollar_offset', 'regression', 'sensitivity', 'monte_carlo'],
      default: 'none',
    },
    documentedAt: { type: 'datetime' },                                          // when designation memo signed
    designationDocumentId: { type: 'uuid' },                                     // links doc_documents

    // ─── Valuation & MTM ───────────────────────────────────────────
    notionalReportingCurrencyCode: { type: 'string', length: 3 },
    notionalReportingAmount: { type: 'decimal', precision: 24, scale: 6 },
    lastMtmValue: { type: 'decimal', precision: 24, scale: 6 },
    lastMtmAt: { type: 'datetime' },
    cumulativeGainLoss: { type: 'decimal', precision: 24, scale: 6 },
    ociPortion: { type: 'decimal', precision: 24, scale: 6 },                    // for cash-flow hedges

    // ─── Lifecycle ─────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_fx_hedge_state_enum',
      enum: ['draft', 'confirmed', 'active', 'partially_settled', 'matured', 'unwound', 'expired', 'cancelled', 'novated', 'amended'],
      required: true,
      default: 'draft',
    },
    confirmedAt: { type: 'datetime' },
    unwoundAt: { type: 'datetime' },
    unwindReason: { type: 'string', length: 300 },

    // ─── Linkage ───────────────────────────────────────────────────
    isdaAgreementRef: { type: 'string', length: 200 },                           // ISDA Master Agreement
    csaCollateralAccountId: { type: 'uuid', reference: { table: 'bank_accounts', field: 'id', onDelete: 'SET NULL' } },
    journalIds: { type: 'jsonb' },                                               // [JE ids posted on this trade lifetime]

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['counterpartyId', 'state'] },
    { columns: ['maturityDate', 'state'] },
    { columns: ['instrumentKind'] },
    { columns: ['hedgeDesignation'] },
  ]
}
