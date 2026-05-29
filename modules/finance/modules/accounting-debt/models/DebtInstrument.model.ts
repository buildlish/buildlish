import { BaseModel, Model } from '@buildlish/core'

/**
 * DebtInstrument — a borrowing facility: term loan, revolving credit,
 * bond, sukuk, MTN, mortgage, line of credit, or BNPL we owe.
 *
 *   `instrumentKind` separates structure; `interestStructure` separates
 *   how interest accrues (fixed, floating, step-up, zero coupon, PIK).
 *   Floating debt carries the reference rate + spread; the engine
 *   re-prices on each reset.
 */
@Model({
  tableName: 'acc_debt_instruments',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DebtInstrument extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    lenderId: { type: 'uuid', required: true, reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    arrangerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },          // for syndicated
    syndicateMembers: { type: 'jsonb' },                                         // [{partnerId, sharePct}]
    facilityAgent: { type: 'string', length: 200 },

    instrumentKind: {
      type: 'enum',
      enumName: 'acc_debt_instrument_kind_enum',
      enum: ['term_loan', 'revolving_credit', 'bond', 'mtn', 'sukuk', 'mortgage', 'asset_backed', 'convertible_note', 'safe_note', 'subordinated', 'mezzanine', 'overdraft', 'invoice_finance', 'export_credit', 'lease_back', 'bnpl_payable'],
      required: true,
    },

    seniority: {
      type: 'enum',
      enumName: 'acc_debt_seniority_enum',
      enum: ['super_senior', 'senior_secured', 'senior_unsecured', 'subordinated', 'junior_subordinated', 'equity_like'],
      default: 'senior_unsecured',
    },
    securityKind: { type: 'string', length: 200 },                              // 'first_lien_all_assets', 'mortgage_HQ', 'unsecured'

    // ─── Money ─────────────────────────────────────────────────────
    currencyCode: { type: 'string', required: true, length: 3 },
    facilityAmount: { type: 'decimal', precision: 24, scale: 6, required: true },
    drawnAmount: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    availableUndrawnAmount: { type: 'decimal', precision: 24, scale: 6 },
    currentPrincipalOutstanding: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    accruedInterestPayable: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    // ─── Dates ─────────────────────────────────────────────────────
    signedDate: { type: 'date' },
    firstDrawdownDate: { type: 'date' },
    maturityDate: { type: 'date', required: true },
    availabilityEndDate: { type: 'date' },                                       // for revolvers

    // ─── Interest ──────────────────────────────────────────────────
    interestStructure: {
      type: 'enum',
      enumName: 'acc_debt_interest_structure_enum',
      enum: ['fixed', 'floating', 'step_up', 'zero_coupon', 'pik_in_kind', 'split_fixed_floating', 'shariah_profit_rate'],
      required: true,
      default: 'fixed',
    },
    fixedRatePct: { type: 'decimal', precision: 9, scale: 4 },
    floatingReferenceRate: { type: 'string', length: 60 },                       // 'SOFR_3M','SAIBOR_3M','EURIBOR_6M'
    floatingSpreadBps: { type: 'integer' },                                      // basis points over reference
    rateResetCadence: {
      type: 'enum',
      enumName: 'acc_debt_rate_reset_cadence_enum',
      enum: ['monthly', 'quarterly', 'semiannual', 'annual', 'event_driven', 'none'],
      default: 'none',
    },
    nextRateResetDate: { type: 'date' },
    dayCountConvention: {
      type: 'enum',
      enumName: 'acc_debt_day_count_enum',
      enum: ['act_act', 'act_360', 'act_365', 'thirty_360', 'thirty_360_e'],
      default: 'act_360',
    },
    paymentCadence: {
      type: 'enum',
      enumName: 'acc_debt_payment_cadence_enum',
      enum: ['monthly', 'quarterly', 'semiannual', 'annual', 'bullet', 'amortizing', 'balloon', 'mandatory_amortization_plus_balloon'],
      required: true,
      default: 'quarterly',
    },
    paymentInArrears: { type: 'boolean', default: true },

    // ─── Fees ──────────────────────────────────────────────────────
    upfrontFeeAmount: { type: 'decimal', precision: 24, scale: 6 },
    commitmentFeePct: { type: 'decimal', precision: 9, scale: 4 },               // on undrawn balance
    agencyFeeAmount: { type: 'decimal', precision: 24, scale: 6 },

    // ─── Prepayment ────────────────────────────────────────────────
    prepaymentAllowed: { type: 'boolean', default: true },
    prepaymentPenaltyKind: {
      type: 'enum',
      enumName: 'acc_debt_prepayment_penalty_kind_enum',
      enum: ['none', 'fixed_amount', 'percent_of_principal', 'make_whole', 'declining_schedule'],
      default: 'none',
    },

    // ─── GL ────────────────────────────────────────────────────────
    debtLiabilityAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    accruedInterestAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    interestExpenseAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    feeExpenseAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    fxGainLossAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    journalId: { type: 'uuid', reference: { table: 'acc_journals', field: 'id', onDelete: 'SET NULL' } },

    // ─── State ──────────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_debt_instrument_state_enum',
      enum: ['draft', 'pending_close', 'active', 'partially_drawn', 'fully_drawn', 'amortizing', 'matured', 'refinanced', 'defaulted', 'restructured', 'paid_off', 'cancelled'],
      required: true,
      default: 'draft',
    },
    refinancedByInstrumentId: { type: 'uuid', reference: { table: 'acc_debt_instruments', field: 'id', onDelete: 'SET NULL' } },

    // ─── Multi-dim ──────────────────────────────────────────────────
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['lenderId', 'state'] },
    { columns: ['state', 'maturityDate'] },
    { columns: ['instrumentKind'] },
    { columns: ['nextRateResetDate'] },
  ]
}
