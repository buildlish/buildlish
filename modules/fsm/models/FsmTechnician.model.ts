import { BaseModel, Model } from '@buildlish/core'

/**
 * FsmTechnician — a field service person. Wraps an HR Employee with
 * field-specific attributes (skills, current location, availability,
 * service-area radius, vehicle).
 */
@Model({ tableName: 'fsm_technicians', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class FsmTechnician extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    userId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    displayName: { type: 'string', length: 200 },
    email: { type: 'string', length: 300 },
    phone: { type: 'string', length: 50 },
    photoUrl: { type: 'string', length: 500 },
    skillIds: { type: 'jsonb' },
    skillTags: { type: 'tags' },
    certifications: { type: 'jsonb' },
    homeBaseAddressLine1: { type: 'string', length: 200 },
    homeBaseCity: { type: 'string', length: 100 },
    homeBaseLatitude: { type: 'decimal', precision: 10, scale: 7 },
    homeBaseLongitude: { type: 'decimal', precision: 10, scale: 7 },
    serviceRadiusKm: { type: 'integer' },
    serviceCountries: { type: 'jsonb' },
    serviceAreaPolygon: { type: 'jsonb' },
    workShiftKind: { type: 'enum', enumName: 'fsm_tech_shift_kind_enum', enum: ['weekday', 'weekend', '24_7', 'on_call'], default: 'weekday' },
    workingHoursCalendarRef: { type: 'string', length: 100 },
    laborRate: { type: 'decimal', precision: 18, scale: 4 },
    overtimeRate: { type: 'decimal', precision: 18, scale: 4 },
    travelRate: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },
    vehicleId: { type: 'uuid', reference: { table: 'fleet_vehicles', field: 'id', onDelete: 'SET NULL' } },
    lastKnownLatitude: { type: 'decimal', precision: 10, scale: 7 },
    lastKnownLongitude: { type: 'decimal', precision: 10, scale: 7 },
    lastKnownLocationAt: { type: 'datetime' },
    currentStatus: {
      type: 'enum', enumName: 'fsm_tech_status_enum',
      enum: ['available', 'en_route', 'on_site', 'on_break', 'unavailable', 'off_shift'],
      default: 'available',
    },
    currentWorkOrderId: { type: 'uuid', reference: { table: 'fsm_work_orders', field: 'id', onDelete: 'SET NULL' } },
    jobsThisWeek: { type: 'integer', default: 0 },
    jobsCompletedThisMonth: { type: 'integer', default: 0 },
    avgJobMinutes: { type: 'decimal', precision: 9, scale: 2 },
    customerSatisfactionPct: { type: 'decimal', precision: 5, scale: 2 },
    isActive: { type: 'boolean', default: true, required: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId'] },
    { columns: ['currentStatus', 'isActive'] },
    { columns: ['homeBaseLatitude', 'homeBaseLongitude'] },
  ]
}
