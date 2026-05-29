import { BaseModel, Model } from '@buildlish/core'

/**
 * DepreciationStep — one row per scheduled depreciation hit. Generated
 * up front from the plan; posted to the GL as their `scheduledDate`
 * passes. After post, `journalEntryId` is set and `state='posted'`.
 *
 * Stays per-period (not aggregated to month-end) so that:
 *   - Partial-period asset sale auto-prorates by skipping/cancelling
 *     remaining steps from the disposal date.
 *   - Impairment writes a one-off step (`stepKind='impairment'`) sized
 *     to the impairment, then supersedes the plan.
 */
@Model({
  tableName: 'acc_depreciation_steps',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class DepreciationStep extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    planId: { type: 'uuid', required: true, reference: { table: 'acc_depreciation_plans', field: 'id', onDelete: 'CASCADE' } },
    assetId: { type: 'uuid', required: true, reference: { table: 'acc_capital_assets', field: 'id', onDelete: 'CASCADE' } },

    sequence: { type: 'integer', required: true },                              // 1, 2, 3 … totalPeriods
    stepKind: {
      type: 'enum',
      enumName: 'acc_depreciation_step_kind_enum',
      enum: ['regular', 'prorated_first', 'prorated_last', 'catchup', 'impairment', 'revaluation', 'disposal_writeoff'],
      required: true,
      default: 'regular',
    },

    scheduledDate: { type: 'date', required: true },
    periodId: { type: 'uuid', reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'SET NULL' } },

    // ─── Amounts (in asset currency) ────────────────────────────────
    currencyCode: { type: 'string', length: 3 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    openingNetBookValue: { type: 'decimal', precision: 24, scale: 6 },
    depreciationAmount: { type: 'decimal', precision: 24, scale: 6, required: true },
    closingNetBookValue: { type: 'decimal', precision: 24, scale: 6 },

    // For units-of-production
    unitsThisPeriod: { type: 'decimal', precision: 18, scale: 4 },

    // ─── Posting ────────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_depreciation_step_state_enum',
      enum: ['scheduled', 'pending_post', 'posted', 'skipped', 'cancelled', 'reversed'],
      required: true,
      default: 'scheduled',
    },
    postedAt: { type: 'datetime' },
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    reversedByStepId: { type: 'uuid', reference: { table: 'acc_depreciation_steps', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'string', length: 300 },
  }

  static indexes = [
    { columns: ['planId', 'sequence'] },
    { columns: ['assetId'] },
    { columns: ['scheduledDate', 'state'] },                                    // cron job picks pending steps by date
    { columns: ['journalEntryId'] },
  ]
}
