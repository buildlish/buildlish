import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * EventsEvent — top-level event record. Conference, webinar, workshop,
 * meetup, hackathon, fundraiser. Carries the public landing slug,
 * venue, dates, capacity, and aggregate registration stats.
 */
@Model({ tableName: 'events_events', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class EventsEvent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 300 },
    subtitle: { type: 'string', length: 500 },
    description: { type: 'text' },
    eventKind: {
      type: 'enum', enumName: 'events_event_kind_enum',
      enum: ['conference', 'webinar', 'workshop', 'training', 'meetup', 'launch_party', 'product_demo', 'hackathon', 'fundraiser', 'exhibition', 'trade_show', 'concert', 'panel', 'networking', 'internal_offsite', 'other'],
      required: true, default: 'conference',
    },
    format: {
      type: 'enum', enumName: 'events_event_format_enum',
      enum: ['in_person', 'virtual', 'hybrid'],
      required: true, default: 'in_person',
    },
    state: {
      type: 'enum', enumName: 'events_event_state_enum',
      enum: ['draft', 'planning', 'registration_open', 'registration_closed', 'in_progress', 'completed', 'cancelled', 'postponed'],
      required: true, default: 'draft',
    },
    startsAt: { type: 'datetime', required: true },
    endsAt: { type: 'datetime', required: true },
    timezone: { type: 'string', length: 60 },
    doorsOpenAt: { type: 'datetime' },
    venueName: { type: 'string', length: 300 },
    venueAddressLine1: { type: 'string', length: 300 },
    venueAddressLine2: { type: 'string', length: 300 },
    venueCity: { type: 'string', length: 120 },
    venueRegion: { type: 'string', length: 120 },
    venuePostalCode: { type: 'string', length: 30 },
    venueCountry: { type: 'string', length: 2 },
    venueLatitude: { type: 'decimal', precision: 10, scale: 7 },
    venueLongitude: { type: 'decimal', precision: 10, scale: 7 },
    virtualPlatform: {
      type: 'enum', enumName: 'events_virtual_platform_enum',
      enum: ['zoom_webinar', 'zoom_meeting', 'google_meet', 'teams', 'webex', 'youtube_live', 'twitch', 'custom_streaming', 'own_app'],
    },
    virtualMeetingUrl: { type: 'string', length: 1000 },
    virtualMeetingId: { type: 'string', length: 200 },
    virtualMeetingPasscode: { type: 'string', length: 200 },
    capacity: { type: 'integer' },
    waitlistEnabled: { type: 'boolean', default: false },
    registrationOpensAt: { type: 'datetime' },
    registrationClosesAt: { type: 'datetime' },
    publicSlug: { type: 'string', length: 200, unique: true },
    publicLandingUrl: { type: 'string', length: 1000 },
    coverImageUrl: { type: 'string', length: 1000 },
    logoImageUrl: { type: 'string', length: 1000 },
    isPublicListed: { type: 'boolean', default: true },
    requireEmailVerification: { type: 'boolean', default: false },
    requireApproval: { type: 'boolean', default: false },
    defaultLocale: { type: 'string', length: 10, default: 'en' },
    languagesSupported: { type: 'jsonb' },
    registrationsConfirmedCount: { type: 'integer', default: 0 },
    registrationsCheckedInCount: { type: 'integer', default: 0 },
    waitlistCount: { type: 'integer', default: 0 },
    revenueGross: { type: 'decimal', precision: 18, scale: 4, default: 0 },
    currencyCode: { type: 'string', length: 3 },
    organiserUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    organiserEmail: { type: 'string', length: 300 },
    contactEmail: { type: 'string', length: 300 },
    contactPhone: { type: 'string', length: 50 },
    postEventSurveyId: { type: 'uuid', reference: { table: 'survey_surveys', field: 'id', onDelete: 'SET NULL' } },
    twitterHashtag: { type: 'string', length: 100 },
    tags: { type: 'tags' },
    customFields: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['publicSlug'], unique: true },
    { columns: ['state', 'startsAt'] },
    { columns: ['eventKind', 'state'] },
    { columns: ['organiserUserId'] },
  ]

  static async actionOpenRegistration(ids: string[]) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'registration_open' })
      eventBus.emit('events:registration_opened', { id })
    }
    return { effect: 'reload' as const, message: `${ids.length} event(s) opened for registration`, type: 'success' as const }
  }

  static async actionCancel(ids: string[], reason?: string) {
    for (const id of ids) {
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('events:cancelled', { id, reason })
    }
    return { effect: 'reload' as const, message: `${ids.length} event(s) cancelled`, type: 'warning' as const }
  }
}
