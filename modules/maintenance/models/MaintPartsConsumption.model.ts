import { BaseModel, Model } from '@buildlish/core'

/**
 * MaintPartsConsumption — parts/consumables drawn from inventory for a
 * work order. Costs roll up into the request's `partsCost`. Refers to
 * the standard `products` catalog so warehouse stock decrements
 * automatically.
 */
@Model({ tableName: 'maint_parts_consumption', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class MaintPartsConsumption extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    requestId: { type: 'uuid', required: true, reference: { table: 'maint_requests', field: 'id', onDelete: 'CASCADE' } },
    equipmentId: { type: 'uuid', reference: { table: 'maint_equipment', field: 'id', onDelete: 'SET NULL' } },
    productId: { type: 'uuid', reference: { table: 'products', field: 'id', onDelete: 'SET NULL' } },
    partCode: { type: 'string', length: 100 },
    partName: { type: 'string', required: true, length: 300 },
    quantity: { type: 'decimal', required: true, precision: 18, scale: 4 },
    unitOfMeasure: { type: 'string', length: 30 },
    unitCost: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    totalCost: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    currencyCode: { type: 'string', length: 3 },
    consumptionKind: {
      type: 'enum', enumName: 'maint_parts_consumption_kind_enum',
      enum: ['replacement', 'consumable', 'lubricant', 'fluid', 'fastener', 'tool', 'safety_gear', 'sub_assembly', 'electronic', 'other'],
      default: 'replacement',
    },
    isWarrantyItem: { type: 'boolean', default: false },
    warrantyMonths: { type: 'integer' },
    oldPartSerialNumber: { type: 'string', length: 200 },
    newPartSerialNumber: { type: 'string', length: 200 },
    sourcedFromWarehouseId: { type: 'uuid', reference: { table: 'ops_warehouses', field: 'id', onDelete: 'SET NULL' } },
    stockMoveId: { type: 'uuid', reference: { table: 'ops_stock_moves', field: 'id', onDelete: 'SET NULL' } },
    consumedAt: { type: 'datetime', required: true, default: 'NOW()' },
    consumedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    notes: { type: 'string', length: 500 },
  }
  static indexes = [
    { columns: ['requestId'] },
    { columns: ['equipmentId', 'consumedAt'] },
    { columns: ['productId'] },
  ]
}
