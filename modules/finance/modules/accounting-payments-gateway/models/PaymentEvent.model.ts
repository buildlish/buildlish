import { BaseModel, Model } from '@buildlish/core'

/**
 * PaymentEvent — append-only log of webhooks and state transitions from
 * the provider for a PaymentSession (or payout). Stores the raw signed
 * payload + a parsed canonical kind so reconciliation and disputes can
 * be re-played without a second roundtrip to the provider.
 */
@Model({
  tableName: 'acc_payment_events',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class PaymentEvent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    sessionId: { type: 'uuid', reference: { table: 'acc_payment_sessions', field: 'id', onDelete: 'SET NULL' } },
    payoutId: { type: 'uuid', reference: { table: 'acc_payouts', field: 'id', onDelete: 'SET NULL' } },
    refundOpId: { type: 'uuid', reference: { table: 'acc_payment_refund_ops', field: 'id', onDelete: 'SET NULL' } },
    processorAccountId: { type: 'uuid', reference: { table: 'acc_processor_accounts', field: 'id', onDelete: 'SET NULL' } },

    providerEventId: { type: 'string', length: 200 },                            // evt_… — dedup
    providerEventType: { type: 'string', length: 200 },                          // 'payment_intent.succeeded'

    canonicalKind: {
      type: 'enum',
      enumName: 'acc_payment_event_canonical_kind_enum',
      enum: ['intent_created', 'authorized', 'captured', 'failed', 'cancelled', 'refunded', 'partial_refund', 'dispute_opened', 'dispute_won', 'dispute_lost', 'chargeback', 'payout_paid', 'payout_failed', 'mandate_active', 'mandate_revoked', 'fraud_review', 'fraud_decline', 'three_ds_required', 'three_ds_authenticated', 'unhandled'],
      required: true,
      default: 'unhandled',
    },

    occurredAt: { type: 'datetime', required: true },
    receivedAt: { type: 'datetime', required: true },

    rawPayload: { type: 'jsonb' },
    signatureHeader: { type: 'string', length: 1000 },
    signatureValid: { type: 'boolean', default: false },

    deliveryAttempt: { type: 'integer', default: 1 },
    processingState: {
      type: 'enum',
      enumName: 'acc_payment_event_processing_state_enum',
      enum: ['queued', 'processed', 'duplicate', 'failed', 'ignored'],
      required: true,
      default: 'queued',
    },
    processedAt: { type: 'datetime' },
    processingError: { type: 'string', length: 1000 },

    // ─── Side effects ──────────────────────────────────────────────
    appliedStateBefore: { type: 'string', length: 60 },
    appliedStateAfter: { type: 'string', length: 60 },
    journalEntryId: { type: 'uuid', reference: { table: 'acc_journal_entries', field: 'id', onDelete: 'SET NULL' } },
  }

  static indexes = [
    { columns: ['providerEventId'] },
    { columns: ['sessionId', 'occurredAt'] },
    { columns: ['processingState'] },
    { columns: ['canonicalKind', 'occurredAt'] },
    { columns: ['processorAccountId'] },
  ]
}
