import { BaseModel, Model } from '@buildlish/core'

/**
 * FxTranslationRate — the period-specific rates used to translate a
 * member entity's functional currency into the group's presentation
 * currency. Three rates per (period × currency pair): average for
 * income statement, closing for balance sheet, historical for equity.
 */
@Model({
  tableName: 'acc_fx_translation_rates',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class FxTranslationRate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    groupId: { type: 'uuid', required: true, reference: { table: 'acc_consolidation_groups', field: 'id', onDelete: 'CASCADE' } },
    periodId: { type: 'uuid', reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'SET NULL' } },
    periodStartDate: { type: 'date', required: true },
    periodEndDate: { type: 'date', required: true },

    fromCurrencyCode: { type: 'string', length: 3, required: true },                              // functional
    toCurrencyCode: { type: 'string', length: 3, required: true },                                // presentation

    averageRate: { type: 'decimal', precision: 18, scale: 8 },                                    // P&L
    closingRate: { type: 'decimal', precision: 18, scale: 8 },                                    // BS
    openingRate: { type: 'decimal', precision: 18, scale: 8 },                                    // BS retained earnings prior

    rateSource: {
      type: 'enum',
      enumName: 'acc_fx_translation_source_enum',
      enum: ['feed', 'manual', 'ecb', 'fed', 'sama', 'central_bank', 'company_policy'],
      default: 'feed',
    },

    isLocked: { type: 'boolean', default: false },                                                // once a consolidation run uses these, lock to preserve auditability
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['groupId', 'periodEndDate', 'fromCurrencyCode'] },
    { columns: ['fromCurrencyCode', 'toCurrencyCode', 'periodEndDate'] },
  ]
}
