import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Shipment — one physical handoff to a carrier.
 *
 * Created when a delivery stock entry is confirmed. Carries:
 *   - the tracking number returned by the carrier API
 *   - the label PDF (stored as attachment; URL cached here)
 *   - declared value, weight, package dimensions
 *   - live status (synced via webhooks or polling)
 */
@Model({
  tableName: 'ops_shipments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Shipment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },     // SHIP/2024/0001
    reference: { type: 'string', length: 100 },

    carrierId: { type: 'uuid', required: true, reference: { table: 'ops_carriers', field: 'id', onDelete: 'RESTRICT' } },
    deliveryMethodId: { type: 'uuid', reference: { table: 'ops_delivery_methods', field: 'id', onDelete: 'SET NULL' } },

    // Source entry (one shipment per stock entry in the basic case)
    stockEntryId: { type: 'uuid', reference: { table: 'ops_stock_entries', field: 'id', onDelete: 'SET NULL' } },
    salesOrderId: { type: 'uuid', reference: { table: 'ops_sales_orders', field: 'id', onDelete: 'SET NULL' } },

    // Parties
    senderPartnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    senderAddress: { type: 'jsonb' },
    receiverPartnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    receiverAddress: { type: 'jsonb' },

    // Carrier response
    trackingNumber: { type: 'string', length: 200 },
    labelUrl: { type: 'string', length: 500 },
    labelFormat: { type: 'string', length: 10 },
    trackingUrl: { type: 'string', length: 500 },

    // Package
    weight: { type: 'decimal', precision: 12, scale: 4 },
    weightUomCode: { type: 'string', length: 20 },
    weightUomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },

    length: { type: 'decimal', precision: 12, scale: 4 },
    width: { type: 'decimal', precision: 12, scale: 4 },
    height: { type: 'decimal', precision: 12, scale: 4 },
    packageCount: { type: 'integer', default: 1 },
    declaredValue: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },

    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    shippingCost: { type: 'decimal', precision: 18, scale: 4 },

    // Status
    state: {
      type: 'enum',
      enumName: 'ops_shipment_state_enum',
      enum: ['draft', 'label_purchased', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'exception', 'returned', 'cancelled'],
      default: 'draft',
      required: true,
    },

    pickedUpAt: { type: 'datetime' },
    estimatedDeliveryAt: { type: 'datetime' },
    deliveredAt: { type: 'datetime' },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['trackingNumber'] },
    { columns: ['carrierId'] },
    { columns: ['state'] },
    { columns: ['stockEntryId'] },
    { columns: ['salesOrderId'] },
  ]

  // ─── Workflow actions ────────────────────────────────────────────────
  // Buying a label is the gate for everything else — once a label exists,
  // the carrier adapter polls (or webhooks update) the status.

  static async actionBuyLabel(ids: string[]) {
    for (const id of ids) {
      const s: any = await (this as any).findById(id)
      if (!s || s.state !== 'draft') continue
      await (this as any).update(id, { state: 'label_purchased' })
      eventBus.emit('shipment:label_purchased', { id, ...s })
    }
    return { effect: 'reload' as const, message: `${ids.length} label(s) purchased`, type: 'success' as const }
  }

  static async actionMarkPickedUp(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'picked_up', pickedUpAt: new Date() })
      eventBus.emit('shipment:picked_up', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} shipment(s) picked up`, type: 'success' as const }
  }

  static async actionMarkInTransit(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'in_transit' })
    }
    return { effect: 'reload' as const, message: `${ids.length} shipment(s) in transit`, type: 'info' as const }
  }

  static async actionMarkDelivered(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'delivered', deliveredAt: new Date() })
      eventBus.emit('shipment:delivered', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} shipment(s) delivered`, type: 'success' as const }
  }

  static async actionFlagException(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'exception' })
    }
    return { effect: 'reload' as const, message: `${ids.length} shipment(s) flagged with exception`, type: 'warning' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'cancelled' })
    }
    return { effect: 'reload' as const, message: `${ids.length} shipment(s) cancelled`, type: 'warning' as const }
  }
}
