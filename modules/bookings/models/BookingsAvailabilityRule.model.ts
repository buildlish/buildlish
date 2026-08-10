import { BaseModel, Model } from '@buildlish/core'

/**
 * BookingsAvailabilityRule — declarative overrides on a resource's
 * base calendar: time off, additional hours, holidays. Rules layer in
 * priority order (lower priority wins).
 */
@Model({ tableName: 'bookings_availability_rules', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class BookingsAvailabilityRule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', length: 200 },
    resourceId: { type: 'uuid', reference: { table: 'bookings_resources', field: 'id', onDelete: 'CASCADE' } },
    resourceGroupId: { type: 'uuid', reference: { table: 'bookings_resource_groups', field: 'id', onDelete: 'CASCADE' } },
    serviceId: { type: 'uuid', reference: { table: 'bookings_services', field: 'id', onDelete: 'CASCADE' } },
    ruleKind: {
      type: 'enum', enumName: 'bookings_avail_rule_kind_enum',
      enum: ['unavailable', 'available_extra', 'lunch_break', 'holiday', 'vacation', 'maintenance', 'recurring_class', 'override_buffer', 'price_override'],
      required: true, default: 'unavailable',
    },
    appliesFrom: { type: 'datetime' },
    appliesTo: { type: 'datetime' },
    recurrenceRule: { type: 'string', length: 500 },
    daysOfWeek: { type: 'jsonb' },
    overrideHourlyRate: { type: 'decimal', precision: 18, scale: 4 },
    overrideCurrencyCode: { type: 'string', length: 3 },
    priority: { type: 'integer', default: 100 },
    isActive: { type: 'boolean', default: true, required: true },
    notes: { type: 'string', length: 500 },
  }
  static indexes = [
    { columns: ['resourceId', 'appliesFrom', 'appliesTo'] },
    { columns: ['serviceId'] },
    { columns: ['ruleKind', 'isActive'] },
  ]
}
