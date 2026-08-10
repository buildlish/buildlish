type FM = Record<string, any>
const MOD = 'bookings'
const auto = (id: string, model: string, f: FM, k?: string) => {
  const out: any[] = [
    { id: `${id}.list`, name: id, model, type: 'list', module: MOD, is_default: true,
      definition: { id: `${id}.list`, name: id, type: 'list', model, search: true, create: true, edit: true, delete: true, fields: f } },
    { id: `${id}.form`, name: id, model, type: 'form', module: MOD, is_default: true,
      definition: { id: `${id}.form`, name: id, type: 'form', model, edit: true, fields: f,
        layout: { tabs: [{ name: 'details', groups: [{ columns: 2, fields: Object.keys(f) }] }] } } },
  ]
  if (k) out.push({ id: `${id}.kanban`, name: id, model, type: 'kanban', module: MOD, is_default: false,
    definition: { id: `${id}.kanban`, name: id, type: 'kanban', model, groupBy: k, limit: 30, fields: f,
      card: { header: f.code ? 'code' : 'name', bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const groupFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  groupKind: { type: 'enum' }, parentGroupId: { type: 'many2one', reference: 'bookings_resource_groups' },
  color: { type: 'color' }, icon: { type: 'string' }, sequence: { type: 'integer' }, isActive: { type: 'boolean' },
}
const resourceFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  resourceKind: { type: 'enum' }, groupId: { type: 'many2one', reference: 'bookings_resource_groups' },
  capacity: { type: 'integer' }, employeeId: { type: 'many2one', reference: 'hr_employees' },
  locationName: { type: 'string' }, timezone: { type: 'string' },
  externalCalendarKind: { type: 'enum' }, hourlyRate: { type: 'decimal' }, sessionRate: { type: 'decimal' },
  currencyCode: { type: 'string' }, isPublishedToPortal: { type: 'boolean' },
  publicBookingUrl: { type: 'string', readonly: true },
  utilisationPctLast30d: { type: 'decimal', readonly: true }, isActive: { type: 'boolean' },
}
const serviceFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  serviceKind: { type: 'enum' }, durationMinutes: { type: 'integer' },
  paddingBeforeMinutes: { type: 'integer' }, paddingAfterMinutes: { type: 'integer' },
  capacity: { type: 'integer' }, waitlistEnabled: { type: 'boolean' },
  cancellationCutoffHours: { type: 'integer' }, rescheduleAllowed: { type: 'boolean' },
  isOnline: { type: 'boolean' }, videoMeetingKind: { type: 'enum' },
  price: { type: 'decimal' }, currencyCode: { type: 'string' },
  requiresPaymentAtBooking: { type: 'boolean' }, refundPolicy: { type: 'enum' },
  isPublishedToPortal: { type: 'boolean' }, publicBookingUrl: { type: 'string', readonly: true },
  bookingsLast30d: { type: 'integer', readonly: true }, isActive: { type: 'boolean' },
}
const ruleFields: FM = {
  name: { type: 'string' },
  resourceId: { type: 'many2one', reference: 'bookings_resources' },
  resourceGroupId: { type: 'many2one', reference: 'bookings_resource_groups' },
  serviceId: { type: 'many2one', reference: 'bookings_services' },
  ruleKind: { type: 'enum' }, appliesFrom: { type: 'datetime' }, appliesTo: { type: 'datetime' },
  recurrenceRule: { type: 'string' }, daysOfWeek: { type: 'json' },
  priority: { type: 'integer' }, isActive: { type: 'boolean' },
}
const bookingFields: FM = {
  code: { type: 'string' }, serviceId: { type: 'many2one', reference: 'bookings_services' },
  primaryResourceId: { type: 'many2one', reference: 'bookings_resources' },
  customerContactId: { type: 'many2one', reference: 'contacts' },
  customerEmail: { type: 'string' }, customerName: { type: 'string' }, customerPhone: { type: 'string' },
  scheduledStart: { type: 'datetime' }, scheduledEnd: { type: 'datetime' },
  durationMinutes: { type: 'integer' }, state: { type: 'enum' },
  confirmedAt: { type: 'datetime', readonly: true }, completedAt: { type: 'datetime', readonly: true },
  cancelledAt: { type: 'datetime', readonly: true }, cancellationReason: { type: 'string' },
  intakeChannel: { type: 'enum' }, publicManagementUrl: { type: 'string', readonly: true },
  isOnline: { type: 'boolean' }, videoMeetingUrl: { type: 'string' },
  price: { type: 'decimal' }, currencyCode: { type: 'string' }, paymentState: { type: 'enum' },
  paymentSessionId: { type: 'many2one', reference: 'acc_payment_sessions' },
  invoiceId: { type: 'many2one', reference: 'acc_invoices' },
  reminderSentCount: { type: 'integer', readonly: true },
  customerRating: { type: 'integer' }, customerComment: { type: 'text' },
}
const participantFields: FM = {
  bookingId: { type: 'many2one', reference: 'bookings_bookings' }, sequence: { type: 'integer' },
  contactId: { type: 'many2one', reference: 'contacts' },
  name: { type: 'string' }, email: { type: 'string' }, phone: { type: 'string' },
  participantKind: { type: 'enum' }, dietaryRestrictions: { type: 'string' },
  accessibilityNeeds: { type: 'string' }, state: { type: 'enum' },
  checkedInAt: { type: 'datetime' }, leftAt: { type: 'datetime' },
}
const waitlistFields: FM = {
  serviceId: { type: 'many2one', reference: 'bookings_services' },
  resourceId: { type: 'many2one', reference: 'bookings_resources' },
  customerContactId: { type: 'many2one', reference: 'contacts' },
  customerEmail: { type: 'string' }, customerName: { type: 'string' },
  desiredFromAt: { type: 'datetime' }, desiredToAt: { type: 'datetime' },
  flexibility: { type: 'enum' }, position: { type: 'integer' }, state: { type: 'enum' },
  offerExpiresAt: { type: 'datetime' },
  offeredBookingId: { type: 'many2one', reference: 'bookings_bookings' },
}

export const allBookingsViews = [
  ...auto('bookingsresourcegroup', 'BookingsResourceGroup', groupFields),
  ...auto('bookingsresource', 'BookingsResource', resourceFields, 'resourceKind'),
  ...auto('bookingsservice', 'BookingsService', serviceFields, 'serviceKind'),
  ...auto('bookingsavailabilityrule', 'BookingsAvailabilityRule', ruleFields, 'ruleKind'),
  ...auto('bookingsbooking', 'BookingsBooking', bookingFields, 'state'),
  ...auto('bookingsbookingparticipant', 'BookingsBookingParticipant', participantFields, 'state'),
  ...auto('bookingswaitlistentry', 'BookingsWaitlistEntry', waitlistFields, 'state'),
]
export { allBookingsViews as allViews }
