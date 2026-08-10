import { BaseModel, Model } from '@buildlish/core'

/**
 * Holiday — public / company holiday. Subtracts from each user's capacity
 * for the day. `applies` controls scope (global, country, branch, custom).
 */
@Model({
  tableName: 'ts_holidays',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Holiday extends BaseModel {
  static schema = {
    id:        { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name:      { type: 'string', required: true, length: 200 },
    date:      { type: 'date', required: true },
    endDate:   { type: 'date', help: 'For multi-day holidays' },

    kind: {
      type: 'enum',
      enumName: 'ts_holiday_kind_enum',
      enum: ['public', 'religious', 'national', 'regional', 'company', 'optional'],
      default: 'public',
      required: true,
    },

    // ── Scope ──
    countryCode: { type: 'string', length: 2 },
    countryId:   { type: 'uuid', reference: { table: 'countries', field: 'id', onDelete: 'CASCADE' } },
    branchId:    { type: 'uuid', reference: { table: 'branches', field: 'id', onDelete: 'CASCADE' } },
    departmentId:{ type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'CASCADE' } },

    // ── Behavior ──
    isHalfDay:    { type: 'boolean', default: false },
    isPaid:       { type: 'boolean', default: true },
    isMandatory:  { type: 'boolean', default: true,
                    help: 'Optional holidays (e.g. floating) don\'t auto-reduce capacity' },

    // ── Recurrence ──
    isRecurring:  { type: 'boolean', default: false },
    recurrenceRule: { type: 'string', length: 200,
                      help: 'iCal RRULE — e.g. "FREQ=YEARLY;BYMONTH=12;BYMONTHDAY=25"' },

    description: { type: 'text' },
    sequence:    { type: 'integer', default: 10 },
    isActive:    { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['date'] },
    { columns: ['countryCode', 'date'] },
    { columns: ['kind'] },
  ]
}
