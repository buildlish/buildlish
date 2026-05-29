import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Route Stop — one stop on a Route. A stop can be a delivery, pickup,
 * return, or a pause (lunch, refuel, depot return).
 *
 *   pending → arrived → completed
 *                   ↘ failed (delivery exception)
 *                   ↘ skipped
 *
 * On `actionComplete` with proof captured, emits `route_stop:completed`
 * which the shipment / tracking-event flow listens to.
 */
@Model({
  tableName: 'ops_route_stops',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class RouteStop extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    routeId: {
      type: 'uuid', required: true,
      reference: { table: 'ops_routes', field: 'id', onDelete: 'CASCADE' },
    },

    sequence: { type: 'integer', default: 10 },                              // order within the route

    // What
    stopType: {
      type: 'enum',
      enumName: 'ops_route_stop_type_enum',
      enum: ['delivery', 'pickup', 'return', 'transfer', 'depot', 'break', 'refuel'],
      default: 'delivery',
    },

    // Linked entities
    shipmentId: { type: 'uuid', reference: { table: 'ops_shipments', field: 'id', onDelete: 'SET NULL' } },
    waybillId: { type: 'uuid', reference: { table: 'ops_waybills', field: 'id', onDelete: 'SET NULL' } },
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },

    // Address
    addressLine1: { type: 'string', length: 500 },
    addressLine2: { type: 'string', length: 500 },
    city: { type: 'string', length: 200 },
    addressState: { type: 'string', length: 200 },                           // geographic region, not workflow state
    postalCode: { type: 'string', length: 30 },
    country: { type: 'string', length: 100 },
    landmark: { type: 'text' },
    contactName: { type: 'string', length: 200 },
    contactPhone: { type: 'string', length: 50 },

    // Geo
    latitude: { type: 'decimal', precision: 10, scale: 7 },
    longitude: { type: 'decimal', precision: 10, scale: 7 },

    // Timing
    plannedArrivalAt: { type: 'datetime' },
    plannedDepartureAt: { type: 'datetime' },
    actualArrivalAt: { type: 'datetime' },
    actualDepartureAt: { type: 'datetime' },
    serviceDurationMinutes: { type: 'integer' },
    timeWindowStart: { type: 'string', length: 5 },                          // '08:00' — earliest acceptable
    timeWindowEnd: { type: 'string', length: 5 },                            // '12:00' — latest acceptable

    // What to hand over
    parcelCount: { type: 'integer' },
    weight: { type: 'decimal', precision: 12, scale: 4 },
    volume: { type: 'decimal', precision: 12, scale: 4 },
    codAmount: { type: 'decimal', precision: 18, scale: 4 },                 // cash to collect
    codCurrencyCode: { type: 'string', length: 3 },

    // Proof of delivery / pickup
    podSignatureUrl: { type: 'string', length: 500 },
    podPhotoUrls: { type: 'jsonb' },
    podRecipientName: { type: 'string', length: 200 },
    podRelationship: { type: 'string', length: 60 },                         // 'self' | 'family' | 'reception' | 'neighbor'
    podCapturedAt: { type: 'datetime' },
    otpVerified: { type: 'boolean', default: false },

    // Outcome
    state: {
      type: 'enum',
      enumName: 'ops_route_stop_state_enum',
      enum: ['pending', 'arrived', 'completed', 'failed', 'skipped'],
      default: 'pending',
      required: true,
    },
    failureReason: { type: 'string', length: 200 },                          // 'customer_unavailable' | 'address_wrong' | 'refused'
    failureNotes: { type: 'text' },
    reattemptCount: { type: 'integer', default: 0 },

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['routeId', 'sequence'] },
    { columns: ['shipmentId'] },
    { columns: ['state'] },
    { columns: ['plannedArrivalAt'] },
  ]

  static async actionArrive(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const s: any = await (this as any).findById(id)
      if (!s || s.state !== 'pending') continue
      await (this as any).update(id, { state: 'arrived', actualArrivalAt: now })
      eventBus.emit('route_stop:arrived', { id, ...s })
    }
    return { effect: 'reload' as const, message: `${ids.length} stop(s) marked arrived`, type: 'info' as const }
  }

  static async actionComplete(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const s: any = await (this as any).findById(id)
      if (!s || s.state === 'completed') continue
      await (this as any).update(id, {
        state: 'completed',
        actualDepartureAt: now,
        podCapturedAt: s.podCapturedAt || now,
      })
      eventBus.emit('route_stop:completed', { id, ...s })
    }
    return { effect: 'reload' as const, message: `${ids.length} stop(s) completed`, type: 'success' as const }
  }

  static async actionFail(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const s: any = await (this as any).findById(id)
      if (!s || s.state === 'failed') continue
      await (this as any).update(id, { state: 'failed', actualDepartureAt: now, reattemptCount: (s.reattemptCount || 0) + 1 })
      eventBus.emit('route_stop:failed', { id, ...s })
    }
    return { effect: 'reload' as const, message: `${ids.length} stop(s) failed`, type: 'danger' as const }
  }

  static async actionSkip(ids: string[]) {
    for (const id of ids) {
      const s: any = await (this as any).findById(id)
      if (!s) continue
      await (this as any).update(id, { state: 'skipped' })
      eventBus.emit('route_stop:skipped', { id, ...s })
    }
    return { effect: 'reload' as const, message: `${ids.length} stop(s) skipped`, type: 'warning' as const }
  }
}
