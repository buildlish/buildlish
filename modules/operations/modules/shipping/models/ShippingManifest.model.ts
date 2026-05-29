import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Shipping Manifest — one document grouping many shipments leaving the
 * warehouse together on the same truck / route / handoff to a carrier.
 *
 *   draft → loaded → dispatched → in_transit → delivered → closed
 *                                            ↘ partially_delivered
 *                                            ↘ cancelled
 *
 * Used for both carrier handover (DHL pickup with N parcels) and
 * internal route-based fleet dispatches (one driver + N stops).
 */
@Model({
  tableName: 'ops_shipping_manifests',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ShippingManifest extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },     // MAN/2026/0001
    reference: { type: 'string', length: 100 },
    description: { type: 'text' },

    // Type of dispatch
    manifestType: {
      type: 'enum',
      enumName: 'ops_shipping_manifest_type_enum',
      enum: ['carrier_handover', 'internal_route', 'transfer', 'return_pickup'],
      default: 'carrier_handover',
    },

    // Routing
    carrierId: { type: 'uuid', reference: { table: 'ops_carriers', field: 'id', onDelete: 'SET NULL' } },
    routeId: { type: 'uuid', reference: { table: 'ops_routes', field: 'id', onDelete: 'SET NULL' } },
    vehicleId: { type: 'uuid', reference: { table: 'ops_vehicles', field: 'id', onDelete: 'SET NULL' } },
    driverId: { type: 'uuid', reference: { table: 'ops_drivers', field: 'id', onDelete: 'SET NULL' } },

    // Origin
    warehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },
    originLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Timeline
    plannedDispatchAt: { type: 'datetime' },
    dispatchedAt: { type: 'datetime' },
    expectedReturnAt: { type: 'datetime' },
    returnedAt: { type: 'datetime' },

    // Contents — pointer to shipments (jsonb for fast read; physical
    // table is `ops_shipments` filtered by manifestId for reporting).
    shipmentIds: { type: 'jsonb' },
    shipmentCount: { type: 'integer', default: 0 },
    parcelCount: { type: 'integer', default: 0 },

    // Weights / values
    totalWeight: { type: 'decimal', precision: 14, scale: 4 },
    totalVolume: { type: 'decimal', precision: 14, scale: 4 },
    totalValue: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'ops_shipping_manifest_state_enum',
      enum: ['draft', 'loaded', 'dispatched', 'in_transit', 'delivered', 'partially_delivered', 'returned', 'cancelled', 'closed'],
      default: 'draft',
      required: true,
    },

    // Driver handoff
    driverSignatureUrl: { type: 'string', length: 500 },
    carrierSignatureUrl: { type: 'string', length: 500 },
    handoverNotes: { type: 'text' },

    // Documents
    manifestPdfUrl: { type: 'string', length: 500 },
    attachments: { type: 'jsonb' },

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['state'] },
    { columns: ['carrierId'] },
    { columns: ['routeId'] },
    { columns: ['driverId'] },
    { columns: ['plannedDispatchAt'] },
  ]

  static async actionLoad(ids: string[]) {
    for (const id of ids) {
      const m: any = await (this as any).findById(id)
      if (!m || m.state !== 'draft') continue
      await (this as any).update(id, { state: 'loaded' })
      eventBus.emit('shipping_manifest:loaded', { id, ...m })
    }
    return { effect: 'reload' as const, message: `${ids.length} manifest(s) loaded`, type: 'info' as const }
  }

  static async actionDispatch(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const m: any = await (this as any).findById(id)
      if (!m || !['loaded', 'draft'].includes(m.state)) continue
      await (this as any).update(id, { state: 'dispatched', dispatchedAt: now })
      eventBus.emit('shipping_manifest:dispatched', { id, ...m })
    }
    return { effect: 'reload' as const, message: `${ids.length} manifest(s) dispatched`, type: 'success' as const }
  }

  static async actionClose(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const m: any = await (this as any).findById(id)
      if (!m || m.state === 'closed') continue
      await (this as any).update(id, { state: 'closed', returnedAt: m.returnedAt || now })
      eventBus.emit('shipping_manifest:closed', { id, ...m })
    }
    return { effect: 'reload' as const, message: `${ids.length} manifest(s) closed`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      const m: any = await (this as any).findById(id)
      if (!m || m.state === 'cancelled') continue
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('shipping_manifest:cancelled', { id, ...m })
    }
    return { effect: 'reload' as const, message: `${ids.length} manifest(s) cancelled`, type: 'warning' as const }
  }
}
