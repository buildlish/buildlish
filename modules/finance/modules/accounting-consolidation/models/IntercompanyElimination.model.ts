import { BaseModel, Model } from '@buildlish/core'

/**
 * IntercompanyElimination — the consolidation-only journal entry that
 * cancels an intercompany transaction at group level. Lives in a
 * special "elimination" journal so standalone reports never see it.
 */
@Model({
  tableName: 'acc_intercompany_eliminations',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class IntercompanyElimination extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    runId: { type: 'uuid', required: true, reference: { table: 'acc_consolidation_runs', field: 'id', onDelete: 'CASCADE' } },

    eliminationKind: {
      type: 'enum',
      enumName: 'acc_intercompany_elimination_kind_enum',
      enum: ['ar_ap_offset', 'revenue_cogs_offset', 'investment_equity', 'unrealized_margin_in_inventory', 'unrealized_margin_in_assets', 'dividend_offset', 'loan_offset', 'manual'],
      required: true,
    },

    transactionIds: { type: 'jsonb' },                                                            // [IntercompanyTransaction ids being eliminated]
    accountPairs: { type: 'jsonb' },                                                              // [{drAccountId, crAccountId, amount}]

    groupCurrencyCode: { type: 'string', length: 3 },
    eliminationAmount: { type: 'decimal', precision: 24, scale: 6 },

    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },           // consolidation-only entry

    state: {
      type: 'enum',
      enumName: 'acc_intercompany_elimination_state_enum',
      enum: ['draft', 'computed', 'posted', 'reversed', 'cancelled'],
      required: true,
      default: 'draft',
    },
    postedAt: { type: 'datetime' },

    rationale: { type: 'text' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['runId', 'state'] },
    { columns: ['eliminationKind'] },
  ]
}
