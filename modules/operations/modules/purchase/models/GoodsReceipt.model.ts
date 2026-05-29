import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Goods Receipt — the warehouse acknowledgement that stock has arrived
 * against a Purchase Order.
 *
 *   draft → in_transit → received → partially_received → returned
 *                                ↘ rejected
 *                                ↘ cancelled
 *
 * On `received`, emits `goods_receipt:received` which the inventory
 * engine listens to: creates a StockMove from `Vendors` (virtual) →
 * the receiving warehouse, opens StockUnits for serialised items, and
 * starts the 3-way match window for the vendor bill.
 */
@Model({
  tableName: 'ops_goods_receipts',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class GoodsReceipt extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },     // GRN/2026/0001
    reference: { type: 'string', length: 100 },                              // vendor's delivery note number
    description: { type: 'text' },

    // What it's a receipt for
    purchaseOrderId: {
      type: 'uuid',
      reference: { table: 'ops_purchase_orders', field: 'id', onDelete: 'RESTRICT' },
    },
    vendorId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },

    // Where
    warehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },
    locationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // Dates
    expectedDate: { type: 'date' },
    receivedAt: { type: 'datetime' },
    receivedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // Carrier / shipping metadata
    carrierName: { type: 'string', length: 200 },                            // free-text courier
    trackingNumber: { type: 'string', length: 200 },
    vehiclePlate: { type: 'string', length: 50 },
    driverName: { type: 'string', length: 200 },

    // QC
    qcRequired: { type: 'boolean', default: false },
    qcPassed: { type: 'boolean' },
    qcNotes: { type: 'text' },
    qcInspectorId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // Discrepancy log
    hasDiscrepancy: { type: 'boolean', default: false },
    discrepancyNotes: { type: 'text' },

    // Lifecycle
    state: {
      type: 'enum',
      enumName: 'ops_goods_receipt_state_enum',
      enum: ['draft', 'in_transit', 'received', 'partially_received', 'returned', 'rejected', 'cancelled'],
      default: 'draft',
      required: true,
    },

    // Documents
    photos: { type: 'jsonb' },                                               // [{ url, caption }]
    attachments: { type: 'jsonb' },

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['purchaseOrderId'] },
    { columns: ['vendorId'] },
    { columns: ['warehouseId'] },
    { columns: ['state'] },
    { columns: ['receivedAt'] },
  ]

  static async actionMarkInTransit(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state !== 'draft') continue
      await (this as any).update(id, { state: 'in_transit' })
      eventBus.emit('goods_receipt:in_transit', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} receipt(s) in transit`, type: 'info' as const }
  }

  static async actionReceive(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'received') continue
      await (this as any).update(id, { state: 'received', receivedAt: now })
      eventBus.emit('goods_receipt:received', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} receipt(s) confirmed`, type: 'success' as const }
  }

  static async actionReturn(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r) continue
      await (this as any).update(id, { state: 'returned' })
      eventBus.emit('goods_receipt:returned', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} receipt(s) returned`, type: 'warning' as const }
  }

  static async actionReject(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'rejected') continue
      await (this as any).update(id, { state: 'rejected' })
      eventBus.emit('goods_receipt:rejected', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} receipt(s) rejected`, type: 'danger' as const }
  }
}
