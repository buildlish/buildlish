import { BaseModel, Model } from '@buildlish/core'

@Model({ tableName: 'bookings_waitlist_entries', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class BookingsWaitlistEntry extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    serviceId: { type: 'uuid', required: true, reference: { table: 'bookings_services', field: 'id', onDelete: 'CASCADE' } },
    resourceId: { type: 'uuid', reference: { table: 'bookings_resources', field: 'id', onDelete: 'SET NULL' } },
    customerContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    customerEmail: { type: 'string', length: 300 },
    customerName: { type: 'string', length: 200 },
    customerPhone: { type: 'string', length: 50 },
    desiredFromAt: { type: 'datetime' },
    desiredToAt: { type: 'datetime' },
    flexibility: { type: 'enum', enumName: 'bookings_waitlist_flex_enum', enum: ['exact', 'same_day', 'same_week', 'flexible'], default: 'flexible' },
    position: { type: 'integer' },
    state: {
      type: 'enum', enumName: 'bookings_waitlist_state_enum',
      enum: ['waiting', 'offered', 'accepted', 'declined', 'converted_to_booking', 'expired', 'cancelled'],
      default: 'waiting', required: true,
    },
    offerExpiresAt: { type: 'datetime' },
    offeredBookingId: { type: 'uuid', reference: { table: 'bookings_bookings', field: 'id', onDelete: 'SET NULL' } },
    publicToken: { type: 'string', length: 100, unique: true },
    notes: { type: 'string', length: 500 },
  }
  static indexes = [
    { columns: ['serviceId', 'state'] },
    { columns: ['customerEmail'] },
    { columns: ['state', 'position'] },
    { columns: ['publicToken'], unique: true },
  ]
}
