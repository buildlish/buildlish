import { BaseModel, Model } from '@buildlish/core'

/**
 * DualPosting — the audit row that says "this primary-book JournalEntry
 * spawned these N secondary-book JournalEntries via this policy". Lets
 * us trace any IFRS line back to its US GAAP / Tax / Mgmt siblings.
 */
@Model({
  tableName: 'acc_dual_postings',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class DualPosting extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    sourceJournalEntryId: { type: 'uuid', required: true, reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'CASCADE' } },
    sourceBookId: { type: 'uuid', required: true, reference: { table: 'acc_accounting_books', field: 'id', onDelete: 'CASCADE' } },

    targetJournalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
    targetBookId: { type: 'uuid', required: true, reference: { table: 'acc_accounting_books', field: 'id', onDelete: 'CASCADE' } },

    postingKind: {
      type: 'enum',
      enumName: 'acc_dual_posting_kind_enum',
      enum: ['identical', 'transformed_by_policy', 'mapped_by_account', 'split_by_rule', 'deferred_in_target', 'suppressed_in_target', 'corrected'],
      required: true,
      default: 'identical',
    },
    policyId: { type: 'uuid', reference: { table: 'acc_book_policies', field: 'id', onDelete: 'SET NULL' } },
    mappingIds: { type: 'jsonb' },                                               // [BookMapping ids applied]

    transformSummary: { type: 'jsonb' },                                         // {originalAmount, newAmount, delta, rationale}
    postedAt: { type: 'datetime' },
    state: {
      type: 'enum',
      enumName: 'acc_dual_posting_state_enum',
      enum: ['scheduled', 'posted', 'failed', 'reversed', 'skipped'],
      required: true,
      default: 'scheduled',
    },
    failureMessage: { type: 'string', length: 1000 },

    notes: { type: 'string', length: 500 },
  }

  static indexes = [
    { columns: ['sourceJournalEntryId'] },
    { columns: ['targetJournalEntryId'] },
    { columns: ['sourceBookId', 'targetBookId'] },
    { columns: ['state'] },
  ]
}
