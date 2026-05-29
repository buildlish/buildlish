import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Stock Entry — header that groups related moves into one document.
 *
 *   Receipt PO-2024-0001          → 5 moves (different SKUs into receiving)
 *   Delivery SO-2024-0042         → 3 moves (different SKUs out to customer)
 *   Internal Transfer DXB→RUH     → 12 moves between two warehouses
 *   Inventory Adjustment INV-001  → N moves for cycle-count delta
 *
 * Entries are the unit of operator action: a picker scans, confirms,
 * and posts a single entry. Confirming the entry confirms all child
 * moves, which in turn updates StockUnit / StockLevel and (if accounting
 * applies) emits the COGS / inventory-asset journal lines.
 */
@Model({
  tableName: 'ops_stock_entries',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class StockEntry extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100, unique: true },   // sequence: RCP/2024/0001
    description: { type: 'text' },

    entryType: {
      type: 'enum',
      enumName: 'ops_entry_type_enum',
      enum: ['receipt', 'delivery', 'internal_transfer', 'manufacturing', 'return', 'adjustment', 'scrap', 'opening_balance'],
      required: true,
      default: 'receipt',
    },

    warehouseId: {
      type: 'uuid',
      reference: { table: 'ops_warehouses', field: 'id', onDelete: 'RESTRICT' },
    },

    // Default locations for child moves (each move can override)
    defaultSourceLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    defaultDestinationLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },

    // Counter-party (vendor for receipt, customer for delivery, sister-warehouse for transfer)
    partnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'RESTRICT' } },
    destinationWarehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },

    // Source document
    sourceModel: { type: 'string', length: 100 },
    sourceRecordId: { type: 'uuid' },
    sourceReference: { type: 'string', length: 100 },

    state: {
      type: 'enum',
      enumName: 'ops_entry_state_enum',
      enum: ['draft', 'waiting', 'partially_available', 'available', 'done', 'cancelled'],
      default: 'draft',
      required: true,
    },

    priority: {
      type: 'enum',
      enumName: 'ops_entry_priority_enum',
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal',
    },

    scheduledAt: { type: 'datetime' },
    doneAt: { type: 'datetime' },

    requestedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    confirmedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // Denormalised counts (auto-maintained)
    moveCount: { type: 'integer', default: 0 },
    totalQty: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    totalValue: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['name'], unique: true },
    { columns: ['entryType'] },
    { columns: ['state'] },
    { columns: ['warehouseId'] },
    { columns: ['partnerId'] },
    { columns: ['sourceModel', 'sourceRecordId'] },
    { columns: ['scheduledAt'] },
  ]

  // ─── Workflow actions ────────────────────────────────────────────────
  // draft → waiting (reserve stock) → available (ready to pick) → done.
  // `stock:entry_done` triggers inventory posting (Dr Inventory / Cr GR-IR
  // for receipts, Dr COGS / Cr Inventory for deliveries).

  static async actionMarkWaiting(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'waiting' })
    }
    return { effect: 'reload' as const, message: `${ids.length} entry/entries awaiting stock`, type: 'info' as const }
  }

  static async actionCheckAvailability(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'available' })
    }
    return { effect: 'reload' as const, message: `${ids.length} entry/entries ready to pick`, type: 'success' as const }
  }

  static async actionValidate(ids: string[]) {
    for (const id of ids) {
      const e: any = await (this as any).findById(id)
      if (!e || e.state === 'done' || e.state === 'cancelled') continue
      await (this as any).update(id, { state: 'done', doneAt: new Date() })
      eventBus.emit('stock:entry_done', { id, ...e, state: 'done' })
    }
    return { effect: 'reload' as const, message: `${ids.length} entry/entries validated`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('stock:entry_cancelled', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} entry/entries cancelled`, type: 'warning' as const }
  }
}
