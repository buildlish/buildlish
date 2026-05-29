import { BaseModel, Model } from '@buildlish/core'

/**
 * Stock Lot — a batch identifier when tracking type is `lot` (one-to-many).
 *
 * Multiple units of a variant share the same lot. Lots carry:
 *   - production/expiry dates
 *   - vendor lot reference
 *   - per-lot landed cost (for SLV costing)
 *   - per-lot attachments (CoA, lab reports, vendor certs)
 *   - per-lot quality status
 *
 * For `serial`-tracked products, use StockUnit directly (each unit IS the lot).
 */
@Model({
  tableName: 'ops_stock_lots',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class StockLot extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    variantId: {
      type: 'uuid',
      required: true,
      reference: { table: 'ops_product_variants', field: 'id', onDelete: 'RESTRICT' },
    },

    lotNumber: { type: 'string', required: true, length: 100 },
    vendorLotRef: { type: 'string', length: 100 },

    // Production / expiry
    productionDate: { type: 'date' },
    expiryDate: { type: 'date' },
    bestBeforeDate: { type: 'date' },
    removalDate: { type: 'date' },             // when this lot must be pulled (FEFO)
    alertDate: { type: 'date' },               // warn-before-expiry

    // Quality
    qualityStatus: {
      type: 'enum',
      enumName: 'ops_lot_quality_enum',
      enum: ['pending', 'released', 'on_hold', 'rejected', 'expired'],
      default: 'pending',
    },

    // Costing — populated when `slv` or `per_lot` is the variant's costing method
    landedCost: { type: 'decimal', precision: 18, scale: 4 },
    unitCost: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },

    // Sourcing
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },

    sourcePartnerId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },         // vendor
    sourcePurchaseOrderId: { type: 'uuid', reference: { table: 'ops_purchase_orders', field: 'id', onDelete: 'SET NULL' } },
    sourceReceiptId: { type: 'uuid', reference: { table: 'ops_stock_entries', field: 'id', onDelete: 'SET NULL' } },

    // Denormalised
    qtyTotal: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    qtyRemaining: { type: 'decimal', precision: 18, scale: 4, default: '0' },

    documentCount: { type: 'integer', default: 0 },
    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['variantId', 'lotNumber'], unique: true },
    { columns: ['lotNumber'] },
    { columns: ['expiryDate'] },
    { columns: ['qualityStatus'] },
  ]
}
