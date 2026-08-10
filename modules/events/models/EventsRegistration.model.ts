import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * EventsRegistration — one attendee on one event. Carries the ticket
 * purchased, payment state, badge/QR token, check-in status, dietary +
 * accessibility preferences, and the cancellation/refund trail.
 */
@Model({ tableName: 'events_registrations', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class EventsRegistration extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    eventId: { type: 'uuid', required: true, reference: { table: 'events_events', field: 'id', onDelete: 'CASCADE' } },
    ticketTypeId: { type: 'uuid', required: true, reference: { table: 'events_ticket_types', field: 'id', onDelete: 'RESTRICT' } },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    attendeeName: { type: 'string', required: true, length: 200 },
    attendeeEmail: { type: 'string', required: true, length: 300 },
    attendeePhone: { type: 'string', length: 50 },
    attendeeCompany: { type: 'string', length: 200 },
    attendeeTitle: { type: 'string', length: 200 },
    attendeeLocale: { type: 'string', length: 10 },
    attendeeCountry: { type: 'string', length: 2 },
    badgeToken: { type: 'string', length: 200, unique: true },
    qrCodeUrl: { type: 'string', length: 1000 },
    state: {
      type: 'enum', enumName: 'events_registration_state_enum',
      enum: ['pending_payment', 'pending_approval', 'confirmed', 'waitlisted', 'cancelled_by_attendee', 'cancelled_by_organiser', 'refunded', 'no_show'],
      required: true, default: 'confirmed',
    },
    paymentState: {
      type: 'enum', enumName: 'events_registration_payment_state_enum',
      enum: ['not_required', 'pending', 'paid', 'partially_paid', 'refunded', 'failed'],
      default: 'not_required',
    },
    pricePaid: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    currencyCode: { type: 'string', length: 3 },
    paymentSessionId: { type: 'uuid', reference: { table: 'acc_payment_sessions', field: 'id', onDelete: 'SET NULL' } },
    invoiceId: { type: 'uuid', reference: { table: 'acc_invoices', field: 'id', onDelete: 'SET NULL' } },
    confirmedAt: { type: 'datetime' },
    cancelledAt: { type: 'datetime' },
    cancellationReason: { type: 'string', length: 500 },
    checkedInAt: { type: 'datetime' },
    checkedOutAt: { type: 'datetime' },
    badgePrintedAt: { type: 'datetime' },
    dietaryRestrictions: { type: 'string', length: 300 },
    accessibilityNeeds: { type: 'string', length: 500 },
    teeShirtSize: { type: 'string', length: 10 },
    selectedSessionIdsJson: { type: 'jsonb' },
    intakeChannel: {
      type: 'enum', enumName: 'events_registration_intake_channel_enum',
      enum: ['public_landing', 'admin_panel', 'embedded_widget', 'walk_in', 'api', 'mobile_app', 'partner_link'],
      default: 'public_landing',
    },
    referralCode: { type: 'string', length: 100 },
    promoCodeApplied: { type: 'string', length: 100 },
    discountAmount: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    additionalAttendeesJson: { type: 'jsonb' },
    customFieldAnswersJson: { type: 'jsonb' },
    confirmationEmailSentAt: { type: 'datetime' },
    reminderSentCount: { type: 'integer', default: 0 },
    postEventSurveyResponseId: { type: 'uuid', reference: { table: 'survey_responses', field: 'id', onDelete: 'SET NULL' } },
    customerRating: { type: 'integer' },
    customerComment: { type: 'text' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['badgeToken'], unique: true },
    { columns: ['eventId', 'state'] },
    { columns: ['attendeeEmail'] },
    { columns: ['ticketTypeId'] },
    { columns: ['contactId'] },
    { columns: ['paymentState'] },
  ]

  static async actionCheckIn(ids: string[]) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { checkedInAt: now })
      eventBus.emit('events:checked_in', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} attendee(s) checked in`, type: 'success' as const }
  }

  static async actionCancel(ids: string[], reason?: string) {
    const now = new Date()
    for (const id of ids) {
      await (this as any).update(id, { state: 'cancelled_by_organiser', cancelledAt: now, cancellationReason: reason })
      eventBus.emit('events:registration_cancelled', { id, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} registration(s) cancelled`, type: 'warning' as const }
  }
}
