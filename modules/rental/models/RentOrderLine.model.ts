import { BaseModel, Model } from '@buildlish/core'

/**
 * RentOrderLine — one rentable variant (or fungible product) on an
 * order. References the standard catalog: `ops_product_variants` for
 * the SKU and `ops_product_instances` for the assigned physical unit
 * (when serialised). Carries computed pricing for the period,
 * pickup/return condition snapshot, and addons.
 */
@Model({ tableName: 'rent_order_lines', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class RentOrderLine extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    orderId: { type: 'uuid', required: true, reference: { table: 'rent_orders', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', required: true, default: 1 },
    productVariantId: { type: 'uuid', required: true, reference: { table: 'ops_product_variants', field: 'id', onDelete: 'RESTRICT' } },
    productTemplateId: { type: 'uuid', reference: { table: 'ops_product_templates', field: 'id', onDelete: 'RESTRICT' } },
    assignedInstanceId: { type: 'uuid', reference: { table: 'ops_product_instances', field: 'id', onDelete: 'SET NULL' } },
    quantity: { type: 'integer', default: 1 },
    rentalKind: {
      type: 'enum', enumName: 'rent_order_line_kind_enum',
      enum: ['hourly', 'daily', 'weekly', 'monthly', 'per_event', 'per_use', 'flat_fee'],
      default: 'daily',
    },
    plannedFrom: { type: 'datetime', required: true },
    plannedTo: { type: 'datetime', required: true },
    actualFrom: { type: 'datetime' },
    actualTo: { type: 'datetime' },
    durationUnits: { type: 'decimal', precision: 12, scale: 4 },
    unitRate: { type: 'decimal', precision: 18, scale: 4 },
    multiplierApplied: { type: 'decimal', precision: 7, scale: 4, default: 1 },
    discountPctApplied: { type: 'decimal', precision: 5, scale: 2 },
    discountAmountApplied: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    subtotalAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    taxAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    totalAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    currencyCode: { type: 'string', length: 3 },
    addOnsJson: { type: 'jsonb' },
    insuranceLevel: {
      type: 'enum', enumName: 'rent_order_line_insurance_enum',
      enum: ['none', 'basic', 'standard', 'premium', 'full_waiver'],
      default: 'none',
    },
    pickupMeterValue: { type: 'decimal', precision: 18, scale: 4 },
    returnMeterValue: { type: 'decimal', precision: 18, scale: 4 },
    pickupFuelLevelPct: { type: 'decimal', precision: 5, scale: 2 },
    returnFuelLevelPct: { type: 'decimal', precision: 5, scale: 2 },
    pickupConditionNotes: { type: 'text' },
    returnConditionNotes: { type: 'text' },
    pickupPhotosJson: { type: 'jsonb' },
    returnPhotosJson: { type: 'jsonb' },
    lateMinutes: { type: 'integer', default: 0 },
    overUsageAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    lateFeeAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    damageFeeAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    state: {
      type: 'enum', enumName: 'rent_order_line_state_enum',
      enum: ['draft', 'reserved', 'allocated', 'picked_up', 'returned', 'damaged', 'lost', 'cancelled'],
      default: 'draft',
    },
  }
  static indexes = [
    { columns: ['orderId', 'sequence'] },
    { columns: ['productVariantId', 'plannedFrom'] },
    { columns: ['assignedInstanceId', 'plannedFrom'] },
    { columns: ['state', 'plannedTo'] },
  ]
}
