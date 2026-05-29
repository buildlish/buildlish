import { BaseModel, Model } from '@buildlish/core'

/**
 * CommissionPlan — the template that defines how reps earn. Plans
 * scope to a team / role / period and declare:
 *   - what triggers the commission (order confirmed, invoice paid,
 *     payment received)
 *   - the calculation (flat percent, tiered, formula)
 *   - clawback rules (return, cancel, refund)
 *   - cap / accelerator / SPIFF
 *
 * Better than Spiff / CaptivateIQ / Xactly:
 *   - First-class GL linkage: `commissionExpenseAccountId`,
 *     `accrualLiabilityAccountId`, `analyticAccountId` so accruals post
 *     correctly without a separate finance tool.
 *   - Plans can stack (`stackable=true`) so a base plan + SPIFF +
 *     accelerator all run cleanly without a custom config.
 */
@Model({
  tableName: 'ops_commission_plans',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CommissionPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    planKind: {
      type: 'enum',
      enumName: 'ops_commission_plan_kind_enum',
      enum: ['flat_percent', 'tiered_revenue', 'tiered_quota', 'flat_per_unit', 'gross_profit_share', 'product_specific', 'milestone_bonus', 'spiff', 'kicker_accelerator', 'team_bonus', 'override_manager', 'custom_formula'],
      required: true,
      default: 'flat_percent',
    },

    // ─── Scope ─────────────────────────────────────────────────────
    salesTeamId: { type: 'uuid', reference: { table: 'ops_sales_teams', field: 'id', onDelete: 'SET NULL' } },
    appliesToRoleCode: { type: 'string', length: 60 },                          // 'AE','SDR','manager'
    productCategoryCodes: { type: 'jsonb' },                                    // ['software','services']
    productVariantIds: { type: 'jsonb' },                                       // narrow scope
    customerSegments: { type: 'jsonb' },                                        // ['enterprise','smb']
    geographyCodes: { type: 'jsonb' },                                          // ['NA','EMEA']

    // ─── Trigger event ────────────────────────────────────────────
    triggerEvent: {
      type: 'enum',
      enumName: 'ops_commission_trigger_event_enum',
      enum: ['order_confirmed', 'invoice_posted', 'invoice_paid', 'payment_received', 'delivery_completed', 'milestone_reached', 'manual'],
      required: true,
      default: 'invoice_paid',
    },
    recognitionLag: {
      type: 'enum',
      enumName: 'ops_commission_recognition_lag_enum',
      enum: ['immediate', 'next_month', 'on_payment', 'on_collection_clear', 'quarter_close'],
      default: 'on_payment',
    },

    // ─── Calculation defaults ─────────────────────────────────────
    flatPercent: { type: 'decimal', precision: 9, scale: 4 },
    flatPerUnit: { type: 'decimal', precision: 18, scale: 6 },
    calculationBasis: {
      type: 'enum',
      enumName: 'ops_commission_calc_basis_enum',
      enum: ['gross_amount', 'net_amount', 'untaxed_amount', 'gross_profit', 'margin_amount', 'units_sold', 'arr', 'mrr'],
      required: true,
      default: 'untaxed_amount',
    },
    formula: { type: 'jsonb' },                                                 // for custom_formula

    // ─── Caps & guardrails ────────────────────────────────────────
    capPerPeriod: { type: 'decimal', precision: 24, scale: 6 },
    floorPerPeriod: { type: 'decimal', precision: 24, scale: 6 },               // minimum draw
    capPerDeal: { type: 'decimal', precision: 24, scale: 6 },

    // ─── Clawback ─────────────────────────────────────────────────
    clawbackEnabled: { type: 'boolean', default: true },
    clawbackWindowDays: { type: 'integer', default: 90 },
    clawbackPolicy: {
      type: 'enum',
      enumName: 'ops_commission_clawback_policy_enum',
      enum: ['full_refund', 'pro_rata', 'graduated_decay', 'none'],
      default: 'pro_rata',
    },

    // ─── Cycle ────────────────────────────────────────────────────
    cycleCadence: {
      type: 'enum',
      enumName: 'ops_commission_cycle_cadence_enum',
      enum: ['monthly', 'quarterly', 'semiannual', 'annual', 'per_deal'],
      required: true,
      default: 'monthly',
    },
    cycleStartDay: { type: 'integer', default: 1 },
    effectiveFrom: { type: 'date' },
    effectiveTo: { type: 'date' },

    // ─── Stacking & approval ──────────────────────────────────────
    stackable: { type: 'boolean', default: false },                             // can combine with other plans
    priority: { type: 'integer', default: 100 },
    requiresApproval: { type: 'boolean', default: false },
    approvalPolicyId: { type: 'uuid', reference: { table: 'acc_approval_policies', field: 'id', onDelete: 'SET NULL' } },

    // ─── GL linkage ───────────────────────────────────────────────
    commissionExpenseAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    accrualLiabilityAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    journalId: { type: 'uuid', reference: { table: 'acc_journals', field: 'id', onDelete: 'SET NULL' } },
    analyticAccountId: { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },

    // ─── Payment ──────────────────────────────────────────────────
    payoutVia: {
      type: 'enum',
      enumName: 'ops_commission_payout_via_enum',
      enum: ['payroll_addition', 'separate_payment_run', 'wallet_credit', 'manual'],
      default: 'payroll_addition',
    },

    currencyCode: { type: 'string', length: 3 },
    isActive: { type: 'boolean', default: true, required: true },
    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['planKind', 'isActive'] },
    { columns: ['salesTeamId'] },
    { columns: ['effectiveFrom', 'effectiveTo'] },
  ]
}
