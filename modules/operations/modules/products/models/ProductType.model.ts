import { BaseModel, Model } from '@buildlish/core'

/**
 * Product type — drives which sub-systems engage for a product.
 *
 *   storable        → tracked in inventory, stock moves fire, costing applies
 *   consumable      → no stock count, no moves, but still has a price
 *   service         → no inventory at all, billable, may be timesheet-linked
 *   digital         → downloadable, license-key, no shipping
 *   serialized_asset → every unit is a distinct asset (cars, machinery, real-estate)
 *
 * This is a seedable table rather than a hardcoded enum so customers can
 * extend it (e.g. "rental_asset", "subscription", "kit"). Each row carries
 * boolean toggles for the engine to inspect.
 */
@Model({
  tableName: 'ops_product_types',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class ProductType extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    // Engine toggles — the inventory / sales / shipping modules check these
    tracksStock: { type: 'boolean', default: true },
    requiresShipping: { type: 'boolean', default: true },
    isService: { type: 'boolean', default: false },
    isDigital: { type: 'boolean', default: false },
    isAsset: { type: 'boolean', default: false },
    canExpire: { type: 'boolean', default: false },

    // Default tracking type for this product type
    defaultTracking: {
      type: 'enum',
      enumName: 'ops_type_tracking_enum',
      enum: ['none', 'lot', 'serial', 'chassis', 'imei'],
      default: 'none',
    },

    icon: { type: 'string', length: 100 },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['isActive'] },
  ]
}
