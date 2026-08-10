import { BaseModel, Model } from '@buildlish/core'

/**
 * StatisticalEntry — a single observation: "on March 31, headcount in
 * the Engineering department was 47". Carries the same multi-dim shape
 * as LedgerEntry so financial / non-financial ratios join cleanly.
 */
@Model({
  tableName: 'acc_statistical_entries',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class StatisticalEntry extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    accountId: { type: 'uuid', required: true, reference: { table: 'acc_statistical_accounts', field: 'id', onDelete: 'RESTRICT' } },
    accountCode: { type: 'string', length: 60 },                                 // denorm

    asOfDate: { type: 'date', required: true },
    periodId: { type: 'uuid', reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'SET NULL' } },
    fiscalYearId: { type: 'uuid', reference: { table: 'acc_fiscal_years', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // ─── Value ─────────────────────────────────────────────────────
    valueDecimal: { type: 'decimal', precision: 24, scale: 6 },
    valueInteger: { type: 'integer' },
    valueCurrencyCode: { type: 'string', length: 3 },                            // when account.valueType='money_amount'
    direction: {
      type: 'enum',
      enumName: 'acc_statistical_entry_direction_enum',
      enum: ['increase', 'decrease', 'absolute', 'snapshot'],
      required: true,
      default: 'snapshot',
    },

    // ─── Dimensions (same as LedgerEntry for clean joins) ─────────
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    branchId: { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'SET NULL' } },
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    productVariantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    campaignId: { type: 'uuid', reference: { table: 'marketing_campaigns', field: 'id', onDelete: 'SET NULL' } },
    analyticAccountId: { type: 'uuid', reference: { table: 'acc_analytic_accounts', field: 'id', onDelete: 'SET NULL' } },
    customDims: { type: 'jsonb' },

    // ─── Source ────────────────────────────────────────────────────
    sourceKind: {
      type: 'enum',
      enumName: 'acc_statistical_entry_source_kind_enum',
      enum: ['manual', 'event_subscription', 'cron_compute', 'webhook', 'imported', 'computed_derivative', 'api'],
      default: 'manual',
    },
    sourceModel: { type: 'string', length: 100 },
    sourceRecordId: { type: 'uuid' },
    recordedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    isAdjustment: { type: 'boolean', default: false },
    adjustsEntryId: { type: 'uuid', reference: { table: 'acc_statistical_entries', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['accountId', 'asOfDate'] },
    { columns: ['accountCode', 'asOfDate'] },
    { columns: ['periodId'] },
    { columns: ['departmentId'] },
    { columns: ['projectId'] },
    { columns: ['productVariantId'] },
    { columns: ['sourceModel', 'sourceRecordId'] },
  ]
}
