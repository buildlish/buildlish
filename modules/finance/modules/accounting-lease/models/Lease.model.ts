import { BaseModel, Model } from '@buildlish/core'

/**
 * Lease — an IFRS 16 / ASC 842 lease contract. On commencement we
 * recognize a right-of-use (RoU) asset and a lease liability; we then
 * amortize the asset and unwind the liability through scheduled
 * payments.
 *
 *   - Both lessee and lessor accounting supported via `partyRole`.
 *   - The RoU asset is *not* a separate model; it's a `CapitalAsset`
 *     row with `assetKind='right_of_use'`. The link is `rouAssetId`.
 *   - `classification` covers IFRS (single model) and ASC's distinction
 *     between operating and finance for lessees, plus the lessor
 *     direct-financing/sales-type/operating split.
 */
@Model({
  tableName: 'acc_leases',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Lease extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // LSE-2026-00001
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    counterpartyId: { type: 'uuid', required: true, reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    partyRole: {
      type: 'enum',
      enumName: 'acc_lease_party_role_enum',
      enum: ['lessee', 'lessor'],
      required: true,
      default: 'lessee',
    },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    leaseKind: {
      type: 'enum',
      enumName: 'acc_lease_kind_enum',
      enum: ['real_estate', 'vehicle_fleet', 'equipment', 'it_hardware', 'software', 'land', 'aircraft', 'other'],
      required: true,
      default: 'real_estate',
    },

    classification: {
      type: 'enum',
      enumName: 'acc_lease_classification_enum',
      enum: ['ifrs_16_single', 'asc_842_operating', 'asc_842_finance', 'asc_842_sales_type', 'asc_842_direct_financing', 'short_term', 'low_value', 'embedded'],
      required: true,
      default: 'ifrs_16_single',
    },

    // ─── Term ──────────────────────────────────────────────────────
    commencementDate: { type: 'date', required: true },
    expiryDate: { type: 'date', required: true },
    leaseTermMonths: { type: 'integer', required: true },
    hasRenewalOption: { type: 'boolean', default: false },
    renewalOptionExercised: { type: 'boolean', default: false },
    renewalProbabilityPct: { type: 'decimal', precision: 5, scale: 2 },                          // for term assessment

    // ─── Payments ──────────────────────────────────────────────────
    paymentFrequency: {
      type: 'enum',
      enumName: 'acc_lease_payment_freq_enum',
      enum: ['monthly', 'quarterly', 'semiannual', 'annual', 'upfront', 'milestone'],
      required: true,
      default: 'monthly',
    },
    paymentInArrears: { type: 'boolean', default: true },
    fixedPaymentAmount: { type: 'decimal', precision: 24, scale: 6 },
    variablePaymentTerms: { type: 'jsonb' },                                                     // CPI/index linkage
    paymentIncrementPct: { type: 'decimal', precision: 9, scale: 4 },                            // annual escalation
    advancePaymentsMade: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    initialDirectCosts: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    leaseIncentivesReceived: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    restorationProvision: { type: 'decimal', precision: 24, scale: 6, default: '0' },

    // ─── Discount rate ─────────────────────────────────────────────
    discountRatePct: { type: 'decimal', precision: 9, scale: 4, required: true },
    discountRateSource: {
      type: 'enum',
      enumName: 'acc_lease_discount_rate_source_enum',
      enum: ['rate_implicit', 'incremental_borrowing_rate', 'risk_free_proxy', 'manual'],
      default: 'incremental_borrowing_rate',
    },

    // ─── Currency & amounts ────────────────────────────────────────
    currencyCode: { type: 'string', length: 3, required: true },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    presentValueLeaseLiability: { type: 'decimal', precision: 24, scale: 6 },                    // PV at commencement
    rouAssetInitialValue: { type: 'decimal', precision: 24, scale: 6 },                          // = PV + IDC + advance - incentives + restoration
    leaseLiabilityCurrent: { type: 'decimal', precision: 24, scale: 6 },
    rouAssetCarryingValue: { type: 'decimal', precision: 24, scale: 6 },

    // ─── GL accounts ───────────────────────────────────────────────
    rouAssetId: { type: 'uuid', reference: { table: 'acc_capital_assets', field: 'id', onDelete: 'SET NULL' } },
    rouAssetAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    leaseLiabilityAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    interestExpenseAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    depreciationExpenseAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    leasePayableAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    journalId: { type: 'uuid', reference: { table: 'acc_journals', field: 'id', onDelete: 'SET NULL' } },

    // ─── State ──────────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_lease_state_enum',
      enum: ['draft', 'pending_signature', 'active', 'modified', 'ended_normal', 'ended_early', 'cancelled'],
      required: true,
      default: 'draft',
    },
    endedAt: { type: 'date' },
    endReason: { type: 'string', length: 300 },

    // ─── Multi-dim ──────────────────────────────────────────────────
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    analyticAccountId: { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['counterpartyId', 'state'] },
    { columns: ['state'] },
    { columns: ['classification'] },
    { columns: ['commencementDate', 'expiryDate'] },
    { columns: ['rouAssetId'] },
  ]
}
