import { BaseModel, Model } from '@buildlish/core'

/**
 * BankFeedWebhookEvent — inbound callback from the aggregator. Every
 * webhook (item login required, new transactions, holdings updated,
 * consent expiring, etc.) lands here first, signature-verified, and is
 * then dispatched to the appropriate handler. Kept as its own table
 * for debuggability + replay.
 */
@Model({
  tableName: 'acc_bank_feed_webhook_events',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Inbound webhook callbacks from bank-feed aggregators — signature-verified, dispatched to handlers, replayable.',
    module: 'accounting-banking',
    nameField: 'code',
    summaryFields: ['providerVendorCode', 'eventKind', 'state', 'receivedAt', 'connectionId'],
  },
})
export class BankFeedWebhookEvent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },

    providerVendorCode: { type: 'string', required: true, length: 100 },
    providerFeedProviderId: { type: 'uuid', reference: { table: 'acc_bank_feed_providers', field: 'id', onDelete: 'SET NULL' } },
    connectionId: { type: 'uuid', reference: { table: 'acc_bank_connections', field: 'id', onDelete: 'SET NULL' } },
    providerConnectionId: { type: 'string', length: 200 },

    eventKind: {
      type: 'enum',
      enumName: 'acc_bank_feed_webhook_event_kind_enum',
      enum: [
        'transactions_default_update', 'transactions_historical_update', 'transactions_initial_update',
        'transactions_removed', 'transactions_refresh_completed',
        'item_login_required', 'item_pending_expiration', 'item_error', 'item_new_accounts_available',
        'item_webhook_updated', 'item_user_permission_revoked',
        'auth_data_available',
        'assets_product_ready', 'assets_error',
        'balance_updated',
        'consent_updated', 'consent_expired', 'consent_revoked',
        'investments_default_update', 'investments_holdings_default_update',
        'liabilities_default_update',
        'income_verification_done',
        'identity_verification_done',
        'payment_status_update', 'payment_returned',
        'sync_completed', 'sync_failed', 'rate_limit_exceeded',
        'other',
      ],
      required: true,
    },
    eventDescription: { type: 'string', length: 500 },

    receivedAt: { type: 'datetime', required: true, default: 'NOW()' },
    signatureHeader: { type: 'string', length: 500 },
    signatureAlgorithm: { type: 'string', length: 60 },
    signatureVerified: { type: 'boolean', default: false },
    signatureVerificationError: { type: 'string', length: 500 },
    remoteIpAddress: { type: 'string', length: 64 },
    userAgent: { type: 'string', length: 500 },
    idempotencyKey: { type: 'string', length: 200 },

    state: {
      type: 'enum',
      enumName: 'acc_bank_feed_webhook_event_state_enum',
      enum: ['received', 'signature_verified', 'signature_rejected', 'dispatched', 'processing', 'processed', 'failed_processing', 'ignored', 'duplicate', 'quarantined', 'replayed'],
      required: true,
      default: 'received',
    },
    dispatchedAt: { type: 'datetime' },
    processedAt: { type: 'datetime' },
    failureReason: { type: 'string', length: 500 },
    failureCount: { type: 'integer', default: 0 },
    lastFailureAt: { type: 'datetime' },
    dispatchedToHandlerCode: { type: 'string', length: 200 },
    dispatchedToSyncRunId: { type: 'uuid', reference: { table: 'acc_bank_sync_runs', field: 'id', onDelete: 'SET NULL' } },

    /** Denormalised counters when the event describes a batch. */
    affectedTransactionsCount: { type: 'integer' },
    createdTransactionIdsJson: { type: 'jsonb' },
    updatedTransactionIdsJson: { type: 'jsonb' },
    removedTransactionIdsJson: { type: 'jsonb' },

    payloadJson: { type: 'jsonb', required: true, help: 'Raw provider payload as received (post signature verification).' },
    payloadDigest: { type: 'string', length: 128, help: 'SHA256 of the raw payload for cheap duplicate detection.' },

    replayOfEventId: { type: 'uuid', reference: { table: 'acc_bank_feed_webhook_events', field: 'id', onDelete: 'SET NULL' } },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['providerVendorCode', 'eventKind', 'receivedAt'] },
    { columns: ['connectionId', 'receivedAt'] },
    { columns: ['state', 'receivedAt'] },
    { columns: ['idempotencyKey'] },
    { columns: ['payloadDigest'] },
    { columns: ['dispatchedToSyncRunId'] },
  ]
}
