import { BaseModel, Model } from '@buildlish/core'

/**
 * RevaluationRun — one execution of period-end FX revaluation. Picks
 * up every monetary account holding foreign-currency balances and
 * computes the unrealized gain/loss at period-end rates.
 *
 *   - Idempotent: re-running for the same period replaces (reverses
 *     prior + posts new) so re-rates pick up corrected FX cleanly.
 *   - Scoped: revalue specific accounts only, or whole company.
 *   - Output: one JournalEntry per run (per company), all lines tagged
 *     `entryKind='fx_revaluation'` for filtering in reports.
 */
@Model({
  tableName: 'acc_revaluation_runs',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class RevaluationRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },         // FXR-2026-03
    name: { type: 'string', length: 200 },

    periodId: { type: 'uuid', required: true, reference: { table: 'acc_accounting_periods', field: 'id', onDelete: 'RESTRICT' } },
    asOfDate: { type: 'date', required: true },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    revaluationKind: {
      type: 'enum',
      enumName: 'acc_revaluation_kind_enum',
      enum: ['period_end', 'spot', 'consolidation_translation', 'ad_hoc'],
      required: true,
      default: 'period_end',
    },
    rateSource: {
      type: 'enum',
      enumName: 'acc_revaluation_rate_source_enum',
      enum: ['ecb', 'fed', 'sama', 'manual', 'feed', 'consolidation_table'],
      default: 'feed',
    },

    // ─── Scope ──────────────────────────────────────────────────────
    scopeKind: {
      type: 'enum',
      enumName: 'acc_revaluation_scope_kind_enum',
      enum: ['all_monetary', 'accounts', 'currencies', 'partners'],
      required: true,
      default: 'all_monetary',
    },
    scopeAccountIds: { type: 'jsonb' },                                          // [Account ids]
    scopeCurrencyCodes: { type: 'jsonb' },                                       // ['USD','EUR']
    scopePartnerIds: { type: 'jsonb' },

    // ─── Lifecycle ──────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_revaluation_state_enum',
      enum: ['draft', 'computing', 'ready_for_review', 'posted', 'reversed', 'failed', 'cancelled'],
      required: true,
      default: 'draft',
    },
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    postedAt: { type: 'datetime' },
    postedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── Output ─────────────────────────────────────────────────────
    gainLossAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },          // unrealized gain/loss
    unrealizedGainAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    unrealizedLossAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    journalId: { type: 'uuid', reference: { table: 'acc_journals', field: 'id', onDelete: 'SET NULL' } },

    // ─── Aggregate ──────────────────────────────────────────────────
    linesEvaluated: { type: 'integer', default: 0 },
    accountsTouched: { type: 'integer', default: 0 },
    totalUnrealizedGain: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    totalUnrealizedLoss: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    netImpact: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    companyCurrencyCode: { type: 'string', length: 3 },

    // ─── Reversal linkage (when re-running) ─────────────────────────
    reversesRunId: { type: 'uuid', reference: { table: 'acc_revaluation_runs', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['periodId', 'state'] },
    { columns: ['asOfDate'] },
    { columns: ['companyId'] },
    { columns: ['journalEntryId'] },
  ]
}
