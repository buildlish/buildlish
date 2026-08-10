import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * RentDamageReport — damage / loss / cleaning / fuel-shortage incident
 * raised on a returned unit. Drives the damage-fee charge that lands
 * on the rental order. Tied to the standard `ops_product_instances`
 * so the unit's lifetime condition rolls up cleanly.
 */
@Model({ tableName: 'rent_damage_reports', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class RentDamageReport extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    orderId: { type: 'uuid', required: true, reference: { table: 'rent_orders', field: 'id', onDelete: 'CASCADE' } },
    orderLineId: { type: 'uuid', reference: { table: 'rent_order_lines', field: 'id', onDelete: 'CASCADE' } },
    productInstanceId: { type: 'uuid', reference: { table: 'ops_product_instances', field: 'id', onDelete: 'SET NULL' } },
    handoverId: { type: 'uuid', reference: { table: 'rent_handovers', field: 'id', onDelete: 'SET NULL' } },
    incidentKind: {
      type: 'enum', enumName: 'rent_damage_report_kind_enum',
      enum: ['cosmetic_damage', 'mechanical_damage', 'electrical_damage', 'missing_accessory', 'missing_part', 'excessive_cleaning', 'fuel_shortage', 'smoke_smell', 'pet_smell', 'late_return', 'lost_unit', 'stolen_unit', 'traffic_violation', 'parking_violation', 'toll_charge', 'other'],
      required: true, default: 'cosmetic_damage',
    },
    severity: {
      type: 'enum', enumName: 'rent_damage_report_severity_enum',
      enum: ['minor', 'moderate', 'major', 'total_loss'],
      default: 'minor',
    },
    occurredAt: { type: 'datetime' },
    discoveredAt: { type: 'datetime', required: true, default: 'NOW()' },
    discoveredByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    description: { type: 'text' },
    photosJson: { type: 'jsonb' },
    estimatedRepairCost: { type: 'decimal', precision: 18, scale: 4 },
    actualRepairCost: { type: 'decimal', precision: 18, scale: 4 },
    chargedToCustomerAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    coveredByInsuranceAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    coveredByDepositAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    currencyCode: { type: 'string', length: 3 },
    chargedToInvoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    insuranceClaimNumber: { type: 'string', length: 200 },
    maintRequestId: { type: 'uuid', reference: { table: 'maint_requests', field: 'id', onDelete: 'SET NULL' } },
    state: {
      type: 'enum', enumName: 'rent_damage_report_state_enum',
      enum: ['draft', 'reported', 'under_review', 'pending_customer_response', 'agreed', 'disputed', 'charged', 'waived', 'in_repair', 'repaired', 'written_off', 'cancelled'],
      required: true, default: 'reported',
    },
    customerNotifiedAt: { type: 'datetime' },
    customerResponseAt: { type: 'datetime' },
    customerAccepted: { type: 'boolean' },
    customerComment: { type: 'text' },
    resolutionNotes: { type: 'text' },
    closedAt: { type: 'datetime' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['orderId', 'state'] },
    { columns: ['productInstanceId', 'discoveredAt'] },
    { columns: ['state', 'severity'] },
  ]

  static async actionChargeCustomer(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'charged' })
      eventBus.emit('rental:damage_charged_to_customer', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} damage report(s) charged`, type: 'warning' as const }
  }

  static async actionWaive(ids: string[], reason?: string) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'waived', resolutionNotes: reason, closedAt: now })
      eventBus.emit('rental:damage_waived', { id, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} damage report(s) waived`, type: 'info' as const }
  }
}
