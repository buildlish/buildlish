import { BaseModel, Model } from '@buildlish/core'

/**
 * BankSyncRun — one execution of fetching transactions/balances/holdings
 * from a BankConnection. Stored permanently for audit, debugging and
 * the trademark "last synced X ago" UI.
 *
 * Improvements over what Midday persists:
 *   - Per-resource counts (transactionsFetched/balancesFetched/holdingsFetched)
 *     instead of one rolled-up number.
 *   - `cursorBefore` / `cursorAfter` for paginated providers — replaying
 *     a single failed run is a single update.
 *   - `triggerSource` so the dashboard can show "last manual sync" vs
 *     "last webhook sync" separately.
 *   - `delta` (jsonb) summarises new + updated + removed counts per
 *     account — the activity feed reads this directly.
 */
@Model({
  tableName: 'acc_bank_sync_runs',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class BankSyncRun extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    connectionId: { type: 'uuid', required: true, reference: { table: 'acc_bank_connections', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer' },                                              // monotonic per connection

    triggerSource: {
      type: 'enum',
      enumName: 'acc_bank_sync_trigger_enum',
      enum: ['scheduled', 'manual', 'webhook', 'reconnect', 'initial', 'retry', 'mcp_agent'],
      required: true,
      default: 'scheduled',
    },
    triggeredByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── Lifecycle ──────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_bank_sync_state_enum',
      enum: ['queued', 'running', 'partial_success', 'completed', 'failed', 'rate_limited', 'cancelled'],
      required: true,
      default: 'queued',
    },
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    durationMs: { type: 'integer' },

    // ─── Pagination cursors (provider-specific) ────────────────────
    cursorBefore: { type: 'string', length: 500 },
    cursorAfter: { type: 'string', length: 500 },

    // ─── Counts per resource ───────────────────────────────────────
    accountsFetched: { type: 'integer', default: 0 },
    balancesFetched: { type: 'integer', default: 0 },
    transactionsFetched: { type: 'integer', default: 0 },
    transactionsNew: { type: 'integer', default: 0 },
    transactionsUpdated: { type: 'integer', default: 0 },
    transactionsRemoved: { type: 'integer', default: 0 },
    holdingsFetched: { type: 'integer', default: 0 },
    statementsFetched: { type: 'integer', default: 0 },

    delta: { type: 'jsonb' },                                                   // {accountId: {new,updated,removed}}

    // ─── Diagnostics ───────────────────────────────────────────────
    errorCode: { type: 'string', length: 100 },
    errorMessage: { type: 'string', length: 2000 },
    providerResponseSnippet: { type: 'jsonb' },                                 // truncated raw payload for debug
    retryOfRunId: { type: 'uuid', reference: { table: 'acc_bank_sync_runs', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['connectionId', 'sequence'] },
    { columns: ['state', 'startedAt'] },
    { columns: ['triggerSource'] },
    { columns: ['startedAt'] },
  ]
}
