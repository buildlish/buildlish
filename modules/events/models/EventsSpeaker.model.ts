import { BaseModel, Model } from '@buildlish/core'

/**
 * EventsSpeaker — person speaking at one or more events. Holds bio,
 * affiliation, social profiles, and the speaker-management state
 * (invited / confirmed / contracted / paid / no-show).
 */
@Model({ tableName: 'events_speakers', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class EventsSpeaker extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true, length: 200 },
    title: { type: 'string', length: 200 },
    company: { type: 'string', length: 200 },
    bio: { type: 'text' },
    shortBio: { type: 'string', length: 500 },
    headshotUrl: { type: 'string', length: 1000 },
    email: { type: 'string', length: 300 },
    phone: { type: 'string', length: 50 },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    websiteUrl: { type: 'string', length: 500 },
    twitterHandle: { type: 'string', length: 100 },
    linkedinUrl: { type: 'string', length: 500 },
    githubHandle: { type: 'string', length: 100 },
    youtubeUrl: { type: 'string', length: 500 },
    languagesSpoken: { type: 'jsonb' },
    expertiseTags: { type: 'tags' },
    eventId: { type: 'uuid', reference: { table: 'events_events', field: 'id', onDelete: 'CASCADE' } },
    state: {
      type: 'enum', enumName: 'events_speaker_state_enum',
      enum: ['prospect', 'invited', 'declined', 'confirmed', 'contracted', 'travel_booked', 'arrived', 'spoke', 'paid_out', 'no_show'],
      default: 'prospect',
    },
    speakerLevel: {
      type: 'enum', enumName: 'events_speaker_level_enum',
      enum: ['keynote', 'featured', 'standard', 'lightning', 'panellist', 'moderator'],
      default: 'standard',
    },
    feeAmount: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    travelStipendAmount: { type: 'decimal', precision: 18, scale: 4 },
    isPaidEngagement: { type: 'boolean', default: false },
    contractSignedAt: { type: 'datetime' },
    notes: { type: 'text' },
  }
  static indexes = [
    { columns: ['eventId', 'state'] },
    { columns: ['email'] },
  ]
}
