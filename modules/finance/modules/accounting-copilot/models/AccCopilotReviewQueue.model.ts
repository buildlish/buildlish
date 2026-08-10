import { BaseModel, Model } from '@buildlish/core'

/**
 * AccCopilotReviewQueue — persisted saved-view of a user's (or team's)
 * inbox of pending `ai_suggestions` in the accounting domain. Filter
 * spec + sort + batch-review preferences. Purely a UI-state model —
 * the queue itself is a query over `ai_suggestions`.
 */
@Model({
  tableName: 'acc_copilot_review_queues',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Saved view of a user or team\'s pending accounting AI suggestions queue.',
    module: 'accounting-copilot',
    nameField: 'name',
    summaryFields: ['code', 'scope', 'ownerUserId', 'unreviewedCount', 'isPinned'],
  },
})
export class AccCopilotReviewQueue extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    scope: {
      type: 'enum',
      enumName: 'acc_copilot_review_queue_scope_enum',
      enum: ['personal', 'team', 'department', 'company_wide'],
      required: true,
      default: 'personal',
    },
    ownerUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },
    teamCode: { type: 'string', length: 60 },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' } },

    filterActionCodesJson: { type: 'jsonb' },
    filterActionKindsJson: { type: 'jsonb' },
    filterDomainAreasJson: { type: 'jsonb' },
    filterConfidenceMin: { type: 'decimal', precision: 4, scale: 3 },
    filterConfidenceMax: { type: 'decimal', precision: 4, scale: 3 },
    filterAmountMin: { type: 'decimal', precision: 18, scale: 4 },
    filterAmountMax: { type: 'decimal', precision: 18, scale: 4 },
    filterCurrencyCodesJson: { type: 'jsonb' },
    filterBookIdsJson: { type: 'jsonb' },
    filterAccountIdsJson: { type: 'jsonb' },
    filterVendorContactIdsJson: { type: 'jsonb' },
    filterAgeOlderThanDays: { type: 'integer' },
    filterAgeYoungerThanDays: { type: 'integer' },
    filterOnlyExpiringSoon: { type: 'boolean', default: false },
    filterOnlyFlaggedAnomaly: { type: 'boolean', default: false },
    filterOnlyRequireHuman: { type: 'boolean', default: false },
    filterExpressionExtra: { type: 'string', length: 1000 },

    sortBy: {
      type: 'enum',
      enumName: 'acc_copilot_review_queue_sort_by_enum',
      enum: ['newest_first', 'oldest_first', 'confidence_desc', 'confidence_asc', 'amount_desc', 'expiring_soon', 'vendor_alpha', 'priority_score'],
      default: 'priority_score',
    },
    batchReviewMode: {
      type: 'enum',
      enumName: 'acc_copilot_review_queue_batch_mode_enum',
      enum: ['single', 'stack_similar', 'compare_side_by_side', 'spreadsheet_bulk_edit'],
      default: 'stack_similar',
    },
    pageSize: { type: 'integer', default: 25 },

    /** Optional narration copilot on this queue — natural-language summary of what's pending. */
    aiSummaryAgentCode: { type: 'string', length: 100 },
    aiSummaryLastRefreshedAt: { type: 'datetime' },
    aiSummarySnapshot: { type: 'text' },

    /** Denormalised counters — refreshed by a cron. */
    unreviewedCount: { type: 'integer', default: 0 },
    unreviewedAmountTotal: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    unreviewedOldestAt: { type: 'datetime' },
    lastRefreshedAt: { type: 'datetime' },

    isPinned: { type: 'boolean', default: false },
    isDefault: { type: 'boolean', default: false, help: 'The user\'s default queue when they open the copilot inbox.' },
    sequence: { type: 'integer', default: 100 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['ownerUserId', 'isActive', 'sequence'] },
    { columns: ['scope', 'teamCode'] },
    { columns: ['companyId'] },
  ]
}
