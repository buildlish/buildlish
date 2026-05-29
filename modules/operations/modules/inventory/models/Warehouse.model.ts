import { BaseModel, Model } from '@buildlish/core'

/**
 * Warehouse — a physical site. Owns the location tree under it and the
 * operational rules (which moves are auto-created on receipt, dispatch,
 * internal transfer, manufacturing, returns).
 *
 * A company can have many warehouses; locations live under a warehouse.
 */
@Model({
  tableName: 'ops_warehouses',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Warehouse extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 20, unique: true }, // short prefix (DXB, RUH, NYC)
    description: { type: 'text' },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'RESTRICT' } },
    addressId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },

    // Default sub-locations (auto-created when the warehouse is created)
    receivingLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    stockLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    shippingLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    qualityLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    scrapLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    transitLocationId: { type: 'uuid', reference: { table: 'ops_stock_locations', field: 'id', onDelete: 'SET NULL' } },
    operationMode: {
      type: 'enum',
      enumName: 'ops_wh_operation_mode_enum',
      enum: ['one_step', 'two_step', 'three_step'],
      default: 'one_step',
    },

    // Realtime push: emit stock change events to a Socket.IO room scoped to this warehouse
    realtimeRoom: { type: 'string', length: 100 },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['companyId'] },
    { columns: ['isActive'] },
  ]
}
