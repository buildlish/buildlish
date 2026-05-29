import { BaseModel, Model } from '@buildlish/core'

/**
 * ProvisionTemplate — the recipe for a recurring provision: "every
 * month, accrue 8.33% of base salary as vacation provision; reverse
 * when the holiday is taken". Defines the trigger, calculation,
 * reversal behaviour, and target GL accounts.
 */
@Model({
  tableName: 'acc_provision_templates',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProvisionTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    provisionKind: {
      type: 'enum',
      enumName: 'acc_provision_kind_enum',
      enum: ['vacation', 'bonus', 'commission', 'warranty', 'restructuring', 'decommissioning', 'onerous_contract', 'legal_dispute', 'regulatory_fine', 'tax_uncertainty', 'environmental_remediation', 'self_insurance', 'pension', 'bad_debt', 'inventory_obsolescence', 'rebate', 'returns_reserve', 'custom'],
      required: true,
    },

    standardsBasis: {
      type: 'enum',
      enumName: 'acc_provision_standards_basis_enum',
      enum: ['ias_37', 'asc_450', 'asc_460', 'ifrs_15_contract_liability', 'ifrs_9_ecl', 'custom'],
      default: 'ias_37',
    },

    // ─── Calculation method ────────────────────────────────────────
    calculationKind: {
      type: 'enum',
      enumName: 'acc_provision_template_calc_kind_enum',
      enum: ['fixed_amount', 'percent_of_base', 'formula', 'best_estimate', 'expected_value_weighted', 'discounted_present_value', 'imported'],
      required: true,
      default: 'percent_of_base',
    },
    baseAccountFilter: { type: 'jsonb' },                                        // which GL lines feed the base
    basePercent: { type: 'decimal', precision: 9, scale: 4 },
    fixedAmount: { type: 'decimal', precision: 24, scale: 6 },
    formula: { type: 'jsonb' },                                                  // custom calc DSL
    discountRatePct: { type: 'decimal', precision: 9, scale: 4 },                // for time-value cases

    // ─── Cadence ───────────────────────────────────────────────────
    cadence: {
      type: 'enum',
      enumName: 'acc_provision_template_cadence_enum',
      enum: ['monthly', 'quarterly', 'semiannual', 'annual', 'on_event', 'one_off'],
      required: true,
      default: 'monthly',
    },
    triggerEvent: { type: 'string', length: 200 },                                // eventBus topic for 'on_event'

    // ─── Reversal behaviour ────────────────────────────────────────
    reversalKind: {
      type: 'enum',
      enumName: 'acc_provision_reversal_kind_enum',
      enum: ['none', 'auto_reverse_next_period', 'consumed_on_event', 'released_on_condition', 'manual'],
      required: true,
      default: 'none',
    },
    consumptionEvent: { type: 'string', length: 200 },                            // 'hr.leave:taken' for vacation
    releaseConditionFormula: { type: 'jsonb' },

    // ─── GL accounts ───────────────────────────────────────────────
    expenseAccountId: { type: 'uuid', required: true, reference: { table: 'acc_accounts', field: 'id', onDelete: 'RESTRICT' } },
    liabilityAccountId: { type: 'uuid', required: true, reference: { table: 'acc_accounts', field: 'id', onDelete: 'RESTRICT' } },
    journalId: { type: 'uuid', reference: { table: 'acc_journals', field: 'id', onDelete: 'SET NULL' } },

    // ─── Approval ──────────────────────────────────────────────────
    requiresApproval: { type: 'boolean', default: false },
    approvalPolicyId: { type: 'uuid', reference: { table: 'acc_approval_policies', field: 'id', onDelete: 'SET NULL' } },

    // ─── Multi-dim defaults ────────────────────────────────────────
    departmentScopeFilter: { type: 'jsonb' },
    projectScopeFilter: { type: 'jsonb' },

    isActive: { type: 'boolean', default: true, required: true },
    effectiveFrom: { type: 'date' },
    effectiveTo: { type: 'date' },
    nextRunDate: { type: 'date' },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['provisionKind', 'isActive'] },
    { columns: ['cadence', 'nextRunDate'] },
  ]
}
