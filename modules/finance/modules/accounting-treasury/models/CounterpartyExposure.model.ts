import { BaseModel, Model } from '@buildlish/core'

/**
 * CounterpartyExposure — running aggregate of how much we are exposed
 * to a specific bank, customer, vendor, or derivative dealer. Used for
 * risk limits, concentration warnings, and covenant calcs.
 *
 * Sum is materialised in this row (refreshed by a scheduler) so reports
 * are O(1). The breakdown jsonb explains the composition.
 */
@Model({
  tableName: 'acc_counterparty_exposures',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class CounterpartyExposure extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    counterpartyKind: {
      type: 'enum',
      enumName: 'acc_counterparty_exposure_kind_enum',
      enum: ['bank_deposit', 'customer_ar', 'vendor_ap_prepaid', 'derivative', 'loan', 'guarantee', 'investment', 'intercompany_loan'],
      required: true,
    },
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'CASCADE' } },
    bankInstitutionId: { type: 'uuid', reference: { table: 'acc_bank_institutions', field: 'id', onDelete: 'SET NULL' } },
    bankAccountId: { type: 'uuid', reference: { table: 'bank_accounts', field: 'id', onDelete: 'SET NULL' } },

    asOfDate: { type: 'date', required: true },
    snapshotKind: {
      type: 'enum',
      enumName: 'acc_counterparty_exposure_snapshot_kind_enum',
      enum: ['intraday', 'eod', 'weekly', 'monthly', 'on_demand'],
      default: 'eod',
    },

    reportingCurrencyCode: { type: 'string', length: 3 },
    grossExposureAmount: { type: 'decimal', precision: 24, scale: 6 },
    nettingApplied: { type: 'decimal', precision: 24, scale: 6 },
    collateralAmount: { type: 'decimal', precision: 24, scale: 6 },
    netExposureAmount: { type: 'decimal', precision: 24, scale: 6 },

    exposureLimit: { type: 'decimal', precision: 24, scale: 6 },
    headroomAmount: { type: 'decimal', precision: 24, scale: 6 },
    headroomPct: { type: 'decimal', precision: 5, scale: 2 },
    limitState: {
      type: 'enum',
      enumName: 'acc_counterparty_exposure_limit_state_enum',
      enum: ['ok', 'warning', 'breach', 'no_limit_set'],
      default: 'no_limit_set',
    },

    breakdown: { type: 'jsonb' },                                                // { ar: 12345, fx_forwards_mtm: 678, deposits: 90000 }

    ratingAgency: { type: 'string', length: 60 },                                // 'S&P','Moody','Fitch'
    creditRating: { type: 'string', length: 20 },
    ratingAsOf: { type: 'date' },

    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['counterpartyKind', 'asOfDate'] },
    { columns: ['partnerId', 'asOfDate'] },
    { columns: ['bankInstitutionId', 'asOfDate'] },
    { columns: ['limitState'] },
  ]
}
