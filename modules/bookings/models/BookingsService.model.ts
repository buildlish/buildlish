import { BaseModel, Model } from '@buildlish/core'

/**
 * BookingsService — the thing a customer books: "30-min consultation",
 * "annual checkup", "couples massage", "court rental — 1 hour". Each
 * service maps to one or many resources.
 */
@Model({ tableName: 'bookings_services', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class BookingsService extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    serviceKind: {
      type: 'enum', enumName: 'bookings_service_kind_enum',
      enum: ['consultation', 'appointment', 'class', 'event', 'reservation', 'rental', 'tour', 'workshop'],
      default: 'consultation',
    },
    durationMinutes: { type: 'integer', required: true, default: 30 },
    paddingBeforeMinutes: { type: 'integer', default: 0 },
    paddingAfterMinutes: { type: 'integer', default: 0 },
    capacity: { type: 'integer', default: 1 },
    minParticipants: { type: 'integer', default: 1 },
    waitlistEnabled: { type: 'boolean', default: false },
    cancellationCutoffHours: { type: 'integer', default: 24 },
    rescheduleAllowed: { type: 'boolean', default: true },
    eligibleResourceIds: { type: 'jsonb' },
    eligibleResourceGroupIds: { type: 'jsonb' },
    requiresAllResources: { type: 'boolean', default: false },
    isOnline: { type: 'boolean', default: false },
    videoMeetingKind: {
      type: 'enum', enumName: 'bookings_service_video_kind_enum',
      enum: ['none', 'zoom', 'google_meet', 'teams', 'whereby', 'jitsi', 'custom_url'],
      default: 'none',
    },
    price: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    requiresPaymentAtBooking: { type: 'boolean', default: false },
    refundPolicy: { type: 'enum', enumName: 'bookings_service_refund_policy_enum', enum: ['full', 'partial', 'none', 'custom'], default: 'none' },
    isPublishedToPortal: { type: 'boolean', default: false },
    publicSlug: { type: 'string', length: 100, unique: true },
    publicBookingUrl: { type: 'string', length: 500 },
    color: { type: 'string', length: 20 },
    icon: { type: 'string', length: 60 },
    bookingsLast30d: { type: 'integer', default: 0 },
    revenueLast30d: { type: 'decimal', precision: 24, scale: 6 },
    isActive: { type: 'boolean', default: true, required: true },
    customFields: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['publicSlug'], unique: true },
    { columns: ['serviceKind', 'isActive'] },
    { columns: ['isPublishedToPortal'] },
  ]
}
