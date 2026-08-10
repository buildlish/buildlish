import { BaseModel, Model } from '@buildlish/core'

/**
 * BookingsResource — anything that can be reserved: a person (consultant,
 * trainer), a room (conference room, treatment room), a piece of
 * equipment (vehicle, projector), or a virtual slot (online demo).
 */
@Model({ tableName: 'bookings_resources', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class BookingsResource extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    resourceKind: {
      type: 'enum', enumName: 'bookings_resource_kind_enum',
      enum: ['person', 'room', 'equipment', 'vehicle', 'virtual', 'table', 'court', 'lane', 'seat', 'class_slot'],
      required: true, default: 'person',
    },
    groupId: { type: 'uuid', reference: { table: 'bookings_resource_groups', field: 'id', onDelete: 'SET NULL' } },
    photoUrl: { type: 'string', length: 500 },
    color: { type: 'string', length: 20 },
    capacity: { type: 'integer', default: 1 },
    minBookingMinutes: { type: 'integer' },
    maxBookingMinutes: { type: 'integer' },
    bufferBeforeMinutes: { type: 'integer', default: 0 },
    bufferAfterMinutes: { type: 'integer', default: 0 },
    advanceBookingMinHours: { type: 'integer' },
    advanceBookingMaxDays: { type: 'integer' },
    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    locationName: { type: 'string', length: 200 },
    timezone: { type: 'string', length: 60 },
    workingHoursCalendarRef: { type: 'string', length: 100 },
    externalCalendarConnectionId: { type: 'string', length: 200 },
    externalCalendarKind: {
      type: 'enum', enumName: 'bookings_resource_ext_cal_kind_enum',
      enum: ['none', 'google_calendar', 'outlook_365', 'ical', 'exchange', 'apple_calendar'],
      default: 'none',
    },
    hourlyRate: { type: 'decimal', precision: 18, scale: 4 },
    sessionRate: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    isPublishedToPortal: { type: 'boolean', default: false },
    publicSlug: { type: 'string', length: 100, unique: true },
    publicBookingUrl: { type: 'string', length: 500 },
    bookingsLast30d: { type: 'integer', default: 0 },
    utilisationPctLast30d: { type: 'decimal', precision: 5, scale: 2 },
    isActive: { type: 'boolean', default: true, required: true },
    notes: { type: 'text' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['publicSlug'], unique: true },
    { columns: ['resourceKind', 'isActive'] },
    { columns: ['groupId'] },
    { columns: ['employeeId'] },
  ]
}
