type FM = Record<string, any>
const MOD = 'events'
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
      card: { header: f.code ? 'code' : (f.name ? 'name' : (f.title ? 'title' : (f.companyName ? 'companyName' : 'id'))), bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const eventFields: FM = {
  code: { type: 'string' }, name: { type: 'string' }, subtitle: { type: 'string' }, description: { type: 'text' },
  eventKind: { type: 'enum' }, format: { type: 'enum' }, state: { type: 'enum' },
  startsAt: { type: 'datetime' }, endsAt: { type: 'datetime' }, timezone: { type: 'string' },
  venueName: { type: 'string' }, venueCity: { type: 'string' }, venueCountry: { type: 'string' },
  virtualPlatform: { type: 'enum' }, virtualMeetingUrl: { type: 'string' },
  capacity: { type: 'integer' }, waitlistEnabled: { type: 'boolean' },
  registrationOpensAt: { type: 'datetime' }, registrationClosesAt: { type: 'datetime' },
  publicSlug: { type: 'string' }, publicLandingUrl: { type: 'string', readonly: true },
  defaultLocale: { type: 'string' }, isPublicListed: { type: 'boolean' },
  registrationsConfirmedCount: { type: 'integer', readonly: true },
  registrationsCheckedInCount: { type: 'integer', readonly: true },
  waitlistCount: { type: 'integer', readonly: true },
  revenueGross: { type: 'decimal', readonly: true }, currencyCode: { type: 'string' },
  organiserUserId: { type: 'many2one', reference: 'users' },
  postEventSurveyId: { type: 'many2one', reference: 'survey_surveys' },
  tags: { type: 'tags' },
}
const ticketFields: FM = {
  eventId: { type: 'many2one', reference: 'events_events' },
  code: { type: 'string' }, name: { type: 'string' }, description: { type: 'text' },
  ticketCategory: { type: 'enum' }, price: { type: 'decimal' }, currencyCode: { type: 'string' }, isFree: { type: 'boolean' },
  salesOpenAt: { type: 'datetime' }, salesCloseAt: { type: 'datetime' },
  quota: { type: 'integer' }, quotaSold: { type: 'integer', readonly: true }, quotaReserved: { type: 'integer', readonly: true },
  minPerOrder: { type: 'integer' }, maxPerOrder: { type: 'integer' },
  requiresApproval: { type: 'boolean' }, requiresAccessCode: { type: 'boolean' },
  grantsAccessToAllSessions: { type: 'boolean' }, isHidden: { type: 'boolean' }, sequence: { type: 'integer' },
}
const regFields: FM = {
  code: { type: 'string' }, eventId: { type: 'many2one', reference: 'events_events' },
  ticketTypeId: { type: 'many2one', reference: 'events_ticket_types' },
  contactId: { type: 'many2one', reference: 'contacts' },
  attendeeName: { type: 'string' }, attendeeEmail: { type: 'string' }, attendeePhone: { type: 'string' },
  attendeeCompany: { type: 'string' }, attendeeTitle: { type: 'string' }, attendeeCountry: { type: 'string' },
  state: { type: 'enum' }, paymentState: { type: 'enum' }, pricePaid: { type: 'decimal' },
  currencyCode: { type: 'string' }, confirmedAt: { type: 'datetime', readonly: true },
  cancelledAt: { type: 'datetime', readonly: true }, cancellationReason: { type: 'string', readonly: true },
  checkedInAt: { type: 'datetime', readonly: true }, checkedOutAt: { type: 'datetime', readonly: true },
  dietaryRestrictions: { type: 'string' }, accessibilityNeeds: { type: 'string' }, teeShirtSize: { type: 'string' },
  intakeChannel: { type: 'enum' }, referralCode: { type: 'string' }, promoCodeApplied: { type: 'string' },
  reminderSentCount: { type: 'integer', readonly: true }, customerRating: { type: 'integer' }, customerComment: { type: 'text' },
}
const sessionFields: FM = {
  title: { type: 'string' }, eventId: { type: 'many2one', reference: 'events_events' },
  code: { type: 'string' }, abstract: { type: 'text' }, sessionKind: { type: 'enum' },
  track: { type: 'string' }, level: { type: 'enum' },
  startsAt: { type: 'datetime' }, endsAt: { type: 'datetime' }, durationMinutes: { type: 'integer' },
  roomName: { type: 'string' }, capacity: { type: 'integer' },
  isFeatured: { type: 'boolean' }, isRecorded: { type: 'boolean' },
  recordingUrl: { type: 'string' }, slidesUrl: { type: 'string' }, liveStreamUrl: { type: 'string' },
  requiresSeparateRegistration: { type: 'boolean' },
  registeredAttendeesCount: { type: 'integer', readonly: true },
  averageRating: { type: 'decimal', readonly: true }, sequence: { type: 'integer' },
  primarySpeakerId: { type: 'many2one', reference: 'events_speakers' },
}
const speakerFields: FM = {
  name: { type: 'string' }, title: { type: 'string' }, company: { type: 'string' },
  bio: { type: 'text' }, shortBio: { type: 'string' }, headshotUrl: { type: 'string' },
  email: { type: 'string' }, phone: { type: 'string' },
  contactId: { type: 'many2one', reference: 'contacts' },
  websiteUrl: { type: 'string' }, twitterHandle: { type: 'string' }, linkedinUrl: { type: 'string' },
  expertiseTags: { type: 'tags' }, eventId: { type: 'many2one', reference: 'events_events' },
  state: { type: 'enum' }, speakerLevel: { type: 'enum' },
  feeAmount: { type: 'decimal' }, currencyCode: { type: 'string' }, travelStipendAmount: { type: 'decimal' },
  isPaidEngagement: { type: 'boolean' }, contractSignedAt: { type: 'datetime' }, notes: { type: 'text' },
}
const sponsorFields: FM = {
  companyName: { type: 'string' }, eventId: { type: 'many2one', reference: 'events_events' },
  contactId: { type: 'many2one', reference: 'contacts' },
  logoUrl: { type: 'string' }, websiteUrl: { type: 'string' },
  primaryContactName: { type: 'string' }, primaryContactEmail: { type: 'string' },
  tier: { type: 'enum' }, state: { type: 'enum' },
  sponsorshipAmount: { type: 'decimal' }, currencyCode: { type: 'string' },
  boothNumber: { type: 'string' }, boothLocation: { type: 'string' },
  deliverablesFulfilledCount: { type: 'integer', readonly: true },
  deliverablesTotalCount: { type: 'integer', readonly: true },
  contractSignedAt: { type: 'datetime' }, invoiceId: { type: 'many2one', reference: 'acc_invoices' },
  notes: { type: 'text' }, sequence: { type: 'integer' },
}
const checkInFields: FM = {
  eventId: { type: 'many2one', reference: 'events_events' },
  registrationId: { type: 'many2one', reference: 'events_registrations' },
  sessionId: { type: 'many2one', reference: 'events_sessions' },
  scannedAt: { type: 'datetime' }, scanKind: { type: 'enum' },
  scanLocation: { type: 'string' }, scannedByUserId: { type: 'many2one', reference: 'users' },
  scannerDeviceId: { type: 'string' }, isDuplicate: { type: 'boolean' }, accepted: { type: 'boolean' },
  rejectionReason: { type: 'string' }, notes: { type: 'string' },
}

export const allEventsViews = [
  ...auto('eventsevent', 'EventsEvent', eventFields, 'state'),
  ...auto('eventstickettype', 'EventsTicketType', ticketFields, 'ticketCategory'),
  ...auto('eventsregistration', 'EventsRegistration', regFields, 'state'),
  ...auto('eventssession', 'EventsSession', sessionFields, 'track'),
  ...auto('eventsspeaker', 'EventsSpeaker', speakerFields, 'state'),
  ...auto('eventssponsor', 'EventsSponsor', sponsorFields, 'tier'),
  ...auto('eventscheckin', 'EventsCheckIn', checkInFields, 'scanKind'),
]
export { allEventsViews as allViews }
