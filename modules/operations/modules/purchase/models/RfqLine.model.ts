import { BaseModel, Model } from '@buildlish/core'

/**
 * RFQ Line — one item the buyer is soliciting prices for.
 * Vendors respond with one `RfqResponseLine` per RFQ line each.
 */
@Model({
  tableName: 'ops_purchase_rfq_lines',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class RfqLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    rfqId: {
      type: 'uuid', required: true,
      reference: { table: 'ops_purchase_rfqs', field: 'id', onDelete: 'CASCADE' },
    },

    sequence: { type: 'integer', default: 10 },

    // What
    variantId: { type: 'uuid', reference: { table: 'ops_product_variants', field: 'id', onDelete: 'SET NULL' } },
    productName: { type: 'string', length: 200 },                            // snapshot or free-text item
    description: { type: 'text' },
    sku: { type: 'string', length: 100 },

    // Quantity expected
    qty: { type: 'decimal', precision: 18, scale: 4, required: true },
    uomCode: { type: 'string', length: 20 },
    uomId: { type: 'uuid', reference: { table: 'ops_uoms', field: 'id', onDelete: 'SET NULL' } },

    // Required spec / quality
    specification: { type: 'text' },                                         // grade, finish, certifications
    requiredCertifications: { type: 'jsonb' },                               // ['ISO9001', 'CE']

    // Budget hint (private to buyer, not always shown to vendor)
    budgetUnitPrice: { type: 'decimal', precision: 18, scale: 4 },
    budgetCurrencyCode: { type: 'string', length: 3 },

    // Delivery
    deliveryDeadline: { type: 'date' },
    deliveryLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },

    notes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['rfqId', 'sequence'] },
    { columns: ['variantId'] },
  ]
}
