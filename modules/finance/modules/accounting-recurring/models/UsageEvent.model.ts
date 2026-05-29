import { BaseModel, Model } from '@buildlish/core'

/**
 * UsageEvent — append-only meter reading for a SubscriptionItem with
 * `itemKind='usage'`. Aggregated at billing time per the item's
 * `usageAggregation` (sum/max/last/unique/avg).
 *
 * Idempotency key (`externalEventId`) protects against duplicate
 * ingestion from upstream meters.
 */
@Model({
  tableName: 'acc_usage_events',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class UsageEvent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    subscriptionId: { type: 'uuid', required: true, reference: { table: 'acc_subscriptions', field: 'id', onDelete: 'CASCADE' } },
    subscriptionItemId: { type: 'uuid', reference: { table: 'acc_subscription_items', field: 'id', onDelete: 'SET NULL' } },

    meterCode: { type: 'string', required: true, length: 100 },                                       // 'api_calls','gb_storage'
    quantity: { type: 'decimal', precision: 18, scale: 6, required: true },

    occurredAt: { type: 'datetime', required: true },
    periodStart: { type: 'date' },                                                                     // the billing period this hits
    periodEnd: { type: 'date' },

    externalEventId: { type: 'string', length: 200 },                                                  // dedupe key
    sourceSystem: { type: 'string', length: 100 },                                                     // e.g. 'api_gateway','data_lake'
    metadata: { type: 'jsonb' },

    state: {
      type: 'enum',
      enumName: 'acc_usage_event_state_enum',
      enum: ['recorded', 'aggregated', 'billed', 'voided', 'disputed'],
      required: true,
      default: 'recorded',
    },
    billedInRunId: { type: 'uuid', reference: { table: 'acc_billing_runs', field: 'id', onDelete: 'SET NULL' } },
  }

  static indexes = [
    { columns: ['subscriptionId', 'meterCode', 'occurredAt'] },
    { columns: ['subscriptionItemId'] },
    { columns: ['externalEventId'] },
    { columns: ['state'] },
  ]
}
