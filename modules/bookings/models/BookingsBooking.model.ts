import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * BookingsBooking — one reservation. Carries the customer, the service,
 * the slot, the assigned resource(s), payment status, and the public
 * token used by the customer to reschedule / cancel.
 */
@Model({ tableName: 'bookings_bookings', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class BookingsBooking extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    serviceId: { type: 'uuid', required: true, reference: { table: 'bookings_services', field: 'id', onDelete: 'RESTRICT' } },
    primaryResourceId: { type: 'uuid', reference: { table: 'bookings_resources', field: 'id', onDelete: 'SET NULL' } },
    additionalResourceIds: { type: 'jsonb' },
    customerContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    customerEmail: { type: 'string', length: 300 },
    customerName: { type: 'string', length: 200 },
    customerPhone: { type: 'string', length: 50 },
    customerNotes: { type: 'text' },
    customerLocale: { type: 'string', length: 10 },
    customerTimezone: { type: 'string', length: 60 },
    scheduledStart: { type: 'datetime', required: true },
    scheduledEnd: { type: 'datetime', required: true },
    durationMinutes: { type: 'integer' },
    timezoneAtBooking: { type: 'string', length: 60 },
    state: {
      type: 'enum', enumName: 'bookings_booking_state_enum',
      enum: ['pending_payment', 'pending_confirmation', 'confirmed', 'in_progress', 'completed', 'no_show', 'cancelled_by_customer', 'cancelled_by_provider', 'refunded', 'rescheduled'],
      required: true, default: 'confirmed',
    },
    confirmedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    cancelledAt: { type: 'datetime' },
    cancellationReason: { type: 'string', length: 300 },
    rescheduleOfBookingId: { type: 'uuid', reference: { table: 'bookings_bookings', field: 'id', onDelete: 'SET NULL' } },
    rescheduleCount: { type: 'integer', default: 0 },
    intakeChannel: {
      type: 'enum', enumName: 'bookings_intake_channel_enum',
      enum: ['public_portal', 'admin_panel', 'phone', 'email', 'walk_in', 'api', 'embedded_widget', 'whatsapp'],
      default: 'public_portal',
    },
    publicToken: { type: 'string', length: 100, unique: true },
    publicManagementUrl: { type: 'string', length: 500 },
    isOnline: { type: 'boolean', default: false },
    videoMeetingUrl: { type: 'string', length: 500 },
    videoMeetingId: { type: 'string', length: 200 },
    icsUid: { type: 'string', length: 300 },
    googleCalendarEventId: { type: 'string', length: 300 },
    outlookCalendarEventId: { type: 'string', length: 300 },
    price: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    paymentState: {
      type: 'enum', enumName: 'bookings_booking_payment_state_enum',
      enum: ['not_required', 'pending', 'paid', 'partially_paid', 'refunded', 'failed'],
      default: 'not_required',
    },
    paymentSessionId: { type: 'uuid', reference: { table: 'acc_payment_sessions', field: 'id', onDelete: 'SET NULL' } },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    reminderSentCount: { type: 'integer', default: 0 },
    confirmationSentAt: { type: 'datetime' },
    lastReminderAt: { type: 'datetime' },
    customerCheckedInAt: { type: 'datetime' },
    customerLeftAt: { type: 'datetime' },
    customerRating: { type: 'integer' },
    customerComment: { type: 'text' },
    salesOrderId: { type: 'uuid', reference: { table: 'ops_sales_orders', field: 'id', onDelete: 'SET NULL' } },
    customFields: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['publicToken'], unique: true },
    { columns: ['scheduledStart', 'state'] },
    { columns: ['primaryResourceId', 'scheduledStart'] },
    { columns: ['customerContactId'] },
    { columns: ['customerEmail'] },
    { columns: ['serviceId', 'state'] },
    { columns: ['paymentState'] },
  ]

  static async actionConfirm(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'confirmed', confirmedAt: now })
      eventBus.emit('bookings:confirmed', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} booking(s) confirmed`, type: 'success' as const }
  }

  static async actionCancel(ids: string[], reason?: string) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'cancelled_by_provider', cancelledAt: now, cancellationReason: reason })
      eventBus.emit('bookings:cancelled', { id, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} booking(s) cancelled`, type: 'warning' as const }
  }
}
