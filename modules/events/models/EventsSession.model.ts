import { BaseModel, Model } from '@buildlish/core'

/**
 * EventsSession — one talk / workshop / panel / break inside an event.
 * Tracks speakers, room, time slot, capacity, recording link, and
 * attendee feedback aggregates.
 */
@Model({ tableName: 'events_sessions', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class EventsSession extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    eventId: { type: 'uuid', required: true, reference: { table: 'events_events', field: 'id', onDelete: 'CASCADE' } },
    code: { type: 'string', length: 60 },
    title: { type: 'string', required: true, length: 300 },
    abstract: { type: 'text' },
    sessionKind: {
      type: 'enum', enumName: 'events_session_kind_enum',
      enum: ['keynote', 'talk', 'workshop', 'panel', 'fireside_chat', 'lightning_talk', 'tutorial', 'qa', 'break', 'meal', 'networking', 'office_hours', 'demo', 'sponsor_session', 'awards'],
      required: true, default: 'talk',
    },
    track: { type: 'string', length: 100 },
    level: {
      type: 'enum', enumName: 'events_session_level_enum',
      enum: ['intro', 'beginner', 'intermediate', 'advanced', 'expert', 'all_levels'],
    },
    startsAt: { type: 'datetime', required: true },
    endsAt: { type: 'datetime', required: true },
    durationMinutes: { type: 'integer' },
    roomName: { type: 'string', length: 200 },
    capacity: { type: 'integer' },
    isFeatured: { type: 'boolean', default: false },
    isRecorded: { type: 'boolean', default: true },
    recordingUrl: { type: 'string', length: 1000 },
    slidesUrl: { type: 'string', length: 1000 },
    liveStreamUrl: { type: 'string', length: 1000 },
    requiresSeparateRegistration: { type: 'boolean', default: false },
    registeredAttendeesCount: { type: 'integer', default: 0 },
    averageRating: { type: 'decimal', precision: 4, scale: 2 },
    sequence: { type: 'integer', default: 10 },
    primarySpeakerId: { type: 'uuid', reference: { table: 'events_speakers', field: 'id', onDelete: 'SET NULL' } },
    additionalSpeakerIdsJson: { type: 'jsonb' },
    sponsorIdsJson: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['eventId', 'startsAt'] },
    { columns: ['eventId', 'track'] },
    { columns: ['primarySpeakerId'] },
  ]
}
