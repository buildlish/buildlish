import { BaseModel, Model } from '@buildlish/core'

/**
 * Tracking Type — pluggable identifier scheme for a tracked unit.
 *
 * Built-in seeds: none, lot, serial, chassis, imei, batch.
 *
 * Customers can register new types (e.g. "mac_address", "license_key",
 * "container_no") with their own validator regex, label, and detail view.
 * Inventory engine looks up by code; the product's `trackingType` is a
 * soft reference (string match, not FK) so seed/customisation never breaks.
 */
@Model({
  tableName: 'ops_tracking_types',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class TrackingType extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', required: true, length: 40, unique: true },
    description: { type: 'text' },

    // How units of this type identify themselves
    identifierLabel: { type: 'string', length: 60 },          // "VIN", "IMEI", "Lot No."
    validatorRegex: { type: 'string', length: 500 },          // server-side validation
    uniquenessScope: {
      type: 'enum',
      enumName: 'ops_tracking_unique_scope_enum',
      enum: ['global', 'tenant', 'product', 'variant'],
      default: 'tenant',
    },

    // Multiplicity: lot = many units share an id; serial = one id per unit
    cardinality: {
      type: 'enum',
      enumName: 'ops_tracking_cardinality_enum',
      enum: ['one_to_many', 'one_to_one'],
      required: true,
      default: 'one_to_one',
    },

    // UI hint: which form/list view to render for instances of this tracking type
    detailViewId: { type: 'string', length: 100 },
    listViewId: { type: 'string', length: 100 },

    icon: { type: 'string', length: 100 },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
  ]
}
