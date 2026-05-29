import { BaseModel, Model } from '@buildlish/core'

/**
 * Public Holiday — non-working day for a country / region.
 * Used by leave counting (LeaveType.countPublicHolidays) and attendance
 * (no expected presence on these days).
 */
@Model({
  tableName: 'hr_public_holidays',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class PublicHoliday extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    date: { type: 'date', required: true },
    endDate: { type: 'date' },                                             // multi-day holidays (Eid)

    // Scope
    countryCode: { type: 'string', length: 3 },                            // 'SA', 'AE', 'US' (null = global)
    regionCode: { type: 'string', length: 60 },                            // 'CA-ON', 'US-NY'
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'CASCADE' } },

    // Type
    holidayType: {
      type: 'enum',
      enumName: 'hr_public_holiday_type_enum',
      enum: ['public', 'religious', 'company', 'optional'],
      default: 'public',
    },
    isWorkingDay: { type: 'boolean', default: false },                     // false = full day off
    isHalfDay: { type: 'boolean', default: false },

    color: { type: 'string', length: 20 },
    description: { type: 'text' },
  }

  static indexes = [
    { columns: ['date'] },
    { columns: ['countryCode', 'date'] },
    { columns: ['companyId'] },
  ]
}
