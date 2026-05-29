import { BaseModel, Model } from '@buildlish/core'

/**
 * DebtCovenant — a covenant attached to a debt instrument (or a debt
 * agreement covering multiple). E.g. "Net Debt / EBITDA ≤ 3.5",
 * "Interest Cover ≥ 4.0x", "Min Liquidity ≥ 50m USD".
 *
 *   - Declarative `formula` says how to compute the metric. The engine
 *     evaluates against LedgerEntry + StatisticalEntry rows.
 *   - `thresholdsKind`, `headroomWarningPct` drive automatic alerting.
 */
@Model({
  tableName: 'acc_debt_covenants',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DebtCovenant extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    instrumentId: { type: 'uuid', reference: { table: 'acc_debt_instruments', field: 'id', onDelete: 'SET NULL' } },     // null = applies to all
    instrumentIds: { type: 'jsonb' },                                            // [debt instrument ids if many]

    covenantKind: {
      type: 'enum',
      enumName: 'acc_debt_covenant_kind_enum',
      enum: ['leverage_ratio', 'interest_coverage', 'fixed_charge_coverage', 'min_liquidity', 'min_ebitda', 'min_revenue', 'max_capex', 'net_worth', 'current_ratio', 'debt_to_equity', 'cash_sweep', 'reporting', 'negative_pledge', 'information', 'custom_financial', 'custom_non_financial'],
      required: true,
    },

    // ─── Formula (declarative) ─────────────────────────────────────
    formula: { type: 'jsonb', required: true },
    /**
     * { numerator: { kind:'aggregate', source:'ledger', accountTypeCodes:['debt_*'], op:'sum' },
     *   denominator: { kind:'rolling_12m', source:'statistical', accountCode:'ebitda', op:'sum' },
     *   resultUnit: 'ratio_x' }
     */
    expectedUnit: { type: 'string', length: 30 },                                // 'ratio','USD_millions','pct'

    // ─── Threshold ─────────────────────────────────────────────────
    operator: {
      type: 'enum',
      enumName: 'acc_debt_covenant_operator_enum',
      enum: ['<=', '<', '>=', '>', '==', '!='],
      required: true,
      default: '<=',
    },
    thresholdValue: { type: 'decimal', precision: 24, scale: 6 },
    secondaryThresholdValue: { type: 'decimal', precision: 24, scale: 6 },        // for range/stepped covenants
    thresholdsByPeriod: { type: 'jsonb' },                                        // override per quarter
    headroomWarningPct: { type: 'decimal', precision: 5, scale: 2, default: '10.00' },

    // ─── Testing cadence ───────────────────────────────────────────
    testCadence: {
      type: 'enum',
      enumName: 'acc_debt_covenant_test_cadence_enum',
      enum: ['monthly', 'quarterly', 'semiannual', 'annual', 'on_drawdown', 'continuous', 'event_driven'],
      required: true,
      default: 'quarterly',
    },
    nextTestDate: { type: 'date' },
    cureRightDays: { type: 'integer', default: 0 },
    breachConsequence: { type: 'string', length: 500 },

    // ─── State ──────────────────────────────────────────────────────
    isActive: { type: 'boolean', default: true, required: true },
    currentStatus: {
      type: 'enum',
      enumName: 'acc_debt_covenant_current_status_enum',
      enum: ['ok', 'watch', 'breach', 'cured', 'waived', 'not_tested', 'cannot_compute'],
      default: 'not_tested',
    },
    lastTestedAt: { type: 'datetime' },
    lastResultValue: { type: 'decimal', precision: 24, scale: 6 },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['instrumentId'] },
    { columns: ['currentStatus', 'isActive'] },
    { columns: ['nextTestDate'] },
  ]
}
