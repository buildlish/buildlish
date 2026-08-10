import { BaseModel, Model } from '@buildlish/core'

/**
 * BookingsBookingParticipant — multi-attendee bookings. Each row is one
 * person attending the class/event/group session linked to the parent
 * booking.
 */
@Model({ tableName: 'bookings_booking_participants', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class BookingsBookingParticipant extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    bookingId: { type: 'uuid', required: true, reference: { table: 'bookings_bookings', field: 'id', onDelete: 'CASCADE' } },
    sequence: { type: 'integer', default: 1 },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    name: { type: 'string', length: 200 },
    email: { type: 'string', length: 300 },
    phone: { type: 'string', length: 50 },
    participantKind: {
      type: 'enum', enumName: 'bookings_participant_kind_enum',
      enum: ['primary_attendee', 'companion', 'minor', 'guest', 'plus_one'],
      default: 'primary_attendee',
    },
    dietaryRestrictions: { type: 'string', length: 300 },
    accessibilityNeeds: { type: 'string', length: 300 },
    specialNotes: { type: 'text' },
    checkedInAt: { type: 'datetime' },
    leftAt: { type: 'datetime' },
    state: {
      type: 'enum', enumName: 'bookings_participant_state_enum',
      enum: ['confirmed', 'checked_in', 'no_show', 'cancelled'],
      default: 'confirmed', required: true,
    },
  }
  static indexes = [
    { columns: ['bookingId', 'sequence'] },
    { columns: ['contactId'] },
    { columns: ['email'] },
  ]
}
