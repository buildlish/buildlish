import { BaseModel, Model } from '@buildlish/core'

/**
 * Tracking Event — append-only log of carrier status pings.
 *
 * Carrier webhooks (or polling) push events here. The shipment's `state`
 * is computed from the latest event. Keeping events as a separate
 * append-only table preserves full delivery history for SLA reporting
 * and customer-portal "where is my package" views.
 */
@Model({
  tableName: 'ops_tracking_events',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: true,
})
export class TrackingEvent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    shipmentId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_shipments', field: 'id', onDelete: 'CASCADE' },
    },

    timestamp: { type: 'datetime', required: true },
    statusCode: { type: 'string', length: 60 },              // carrier raw code (e.g. 'OD' for out-for-delivery)
    statusLabel: { type: 'string', length: 200 },
    statusGroup: {
      type: 'enum',
      enumName: 'ops_tracking_status_group_enum',
      enum: ['picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'exception', 'returned'],
    },

    location: { type: 'string', length: 200 },
    city: { type: 'string', length: 100 },
    country: { type: 'string', length: 60 },

    description: { type: 'text' },
    rawPayload: { type: 'jsonb' },                           // full carrier payload for debugging
  }

  static indexes = [
    { columns: ['shipmentId', 'timestamp'] },
    { columns: ['statusGroup'] },
  ]
}
