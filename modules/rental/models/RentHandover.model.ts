import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * RentHandover — physical exchange event: customer pickup, return,
 * mid-rental swap, internal transfer. Captures who signed, the
 * condition snapshot, the meter/fuel reading, and photos.
 */
@Model({ tableName: 'rent_handovers', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class RentHandover extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    orderId: { type: 'uuid', required: true, reference: { table: 'rent_orders', field: 'id', onDelete: 'CASCADE' } },
    orderLineId: { type: 'uuid', reference: { table: 'rent_order_lines', field: 'id', onDelete: 'CASCADE' } },
    productInstanceId: { type: 'uuid', reference: { table: 'ops_product_instances', field: 'id', onDelete: 'SET NULL' } },
    handoverKind: {
      type: 'enum', enumName: 'rent_handover_kind_enum',
      enum: ['customer_pickup', 'customer_return', 'mid_rental_swap', 'delivery_to_customer', 'collection_from_customer', 'internal_transfer', 'cleaning_pickup', 'service_dropoff'],
      required: true, default: 'customer_pickup',
    },
    occurredAt: { type: 'datetime', required: true, default: 'NOW()' },
    locationName: { type: 'string', length: 200 },
    handledByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    handledByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    customerSignatureImageUrl: { type: 'string', length: 1000 },
    employeeSignatureImageUrl: { type: 'string', length: 1000 },
    customerSignedAt: { type: 'datetime' },
    meterValue: { type: 'decimal', precision: 18, scale: 4 },
    fuelLevelPct: { type: 'decimal', precision: 5, scale: 2 },
    odometerReading: { type: 'decimal', precision: 18, scale: 4 },
    conditionNotes: { type: 'text' },
    accessoriesChecklistJson: { type: 'jsonb' },
    photosJson: { type: 'jsonb' },
    state: {
      type: 'enum', enumName: 'rent_handover_state_enum',
      enum: ['pending', 'in_progress', 'completed', 'disputed', 'cancelled'],
      default: 'completed',
    },
    notes: { type: 'string', length: 500 },
  }
  static indexes = [
    { columns: ['orderId', 'occurredAt'] },
    { columns: ['productInstanceId', 'occurredAt'] },
    { columns: ['handoverKind', 'occurredAt'] },
  ]

  static async actionComplete(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'completed', occurredAt: now })
      eventBus.emit('rental:handover_completed', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} handover(s) completed`, type: 'success' as const }
  }
}
