import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * RentOrder — one customer rental transaction. Holds the customer,
 * pickup/return windows, locations, deposit state, lines, total
 * pricing, and the lifecycle from quote → reserved → out → returned →
 * invoiced.
 */
@Model({ tableName: 'rent_orders', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class RentOrder extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    customerContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    customerName: { type: 'string', length: 200 },
    customerEmail: { type: 'string', length: 300 },
    customerPhone: { type: 'string', length: 50 },
    customerDriverLicenseNumber: { type: 'string', length: 60 },
    customerLicenseImageUrl: { type: 'string', length: 1000 },
    customerIdNumber: { type: 'string', length: 60 },
    secondaryDriverName: { type: 'string', length: 200 },
    plannedPickupAt: { type: 'datetime', required: true },
    plannedReturnAt: { type: 'datetime', required: true },
    actualPickupAt: { type: 'datetime' },
    actualReturnAt: { type: 'datetime' },
    pickupLocationName: { type: 'string', length: 200 },
    returnLocationName: { type: 'string', length: 200 },
    requiresDeliveryToCustomer: { type: 'boolean', default: false },
    deliveryAddressJson: { type: 'jsonb' },
    state: {
      type: 'enum', enumName: 'rent_order_state_enum',
      enum: ['quote', 'pending_payment', 'reserved', 'pending_handover', 'out_for_rent', 'overdue', 'returned_awaiting_inspection', 'returned_clean', 'damaged_in_return', 'cancelled', 'no_show', 'invoiced', 'completed', 'disputed'],
      required: true, default: 'quote',
    },
    paymentState: {
      type: 'enum', enumName: 'rent_order_payment_state_enum',
      enum: ['not_required', 'pending', 'deposit_authorised', 'deposit_captured', 'rental_paid', 'partially_paid', 'fully_paid', 'refunded', 'failed'],
      default: 'not_required',
    },
    depositAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    depositAuthorisedAt: { type: 'datetime' },
    depositCapturedAmount: { type: 'decimal', precision: 18, scale: 4 },
    depositReleasedAt: { type: 'datetime' },
    rentalSubtotal: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    addOnSubtotal: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    deliverySubtotal: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    insuranceSubtotal: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    discountAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    lateFeeAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    damageFeeAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    fuelChargeAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    cleaningFeeAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    taxAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    totalAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    currencyCode: { type: 'string', length: 3 },
    promoCodeApplied: { type: 'string', length: 60 },
    loyaltyMemberId: { type: 'uuid', reference: { table: 'loy_members', field: 'id', onDelete: 'SET NULL' } },
    intakeChannel: {
      type: 'enum', enumName: 'rent_order_intake_channel_enum',
      enum: ['storefront_self_serve', 'admin_panel', 'phone', 'email', 'walk_in', 'partner_aggregator', 'api', 'embedded_widget'],
      default: 'storefront_self_serve',
    },
    paymentSessionId: { type: 'uuid', reference: { table: 'acc_payment_sessions', field: 'id', onDelete: 'SET NULL' } },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    salesOrderId: { type: 'uuid', reference: { table: 'ops_sales_orders', field: 'id', onDelete: 'SET NULL' } },
    publicManagementUrl: { type: 'string', length: 1000 },
    publicToken: { type: 'string', length: 100, unique: true },
    cancellationReason: { type: 'string', length: 300 },
    customerRating: { type: 'integer' },
    customerComment: { type: 'text' },
    internalNotes: { type: 'text' },
    customFields: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['publicToken'], unique: true },
    { columns: ['state', 'plannedPickupAt'] },
    { columns: ['customerContactId'] },
    { columns: ['customerEmail'] },
    { columns: ['paymentState'] },
  ]

  static async actionConfirm(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'reserved' })
      eventBus.emit('rental:order_reserved', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} order(s) reserved`, type: 'success' as const }
  }

  static async actionCancel(ids: string[], reason?: string) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'cancelled', cancellationReason: reason })
      eventBus.emit('rental:order_cancelled', { id, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} order(s) cancelled`, type: 'warning' as const }
  }
}
