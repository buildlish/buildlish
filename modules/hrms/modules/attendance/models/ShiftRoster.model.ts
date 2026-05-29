import { BaseModel, Model } from '@buildlish/core'

/**
 * Shift Roster — assigns a Shift to an Employee for a date range.
 * Lets you stagger weeks, weekend rotations, on-call schedules without
 * touching the contract's default shift.
 *
 * Resolution: when computing expected attendance for a day, find the
 * most-specific roster row covering that date for the employee, else
 * fall back to the contract's `shiftId`.
 */
@Model({
  tableName: 'hr_shift_rosters',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ShiftRoster extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', length: 200 },                                 // 'Q3 night rotation — Alice'

    employeeId: {
      type: 'uuid', required: true,
      reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' },
    },
    shiftId: {
      type: 'uuid', required: true,
      reference: { table: 'hr_shifts', field: 'id', onDelete: 'RESTRICT' },
    },

    startDate: { type: 'date', required: true },
    endDate: { type: 'date' },                                             // null = open-ended

    // Override the shift's workDaysMask just for this roster (e.g. Sat-only)
    workDaysMaskOverride: { type: 'integer' },

    priority: { type: 'integer', default: 10 },                            // higher wins on overlap
    state: {
      type: 'enum',
      enumName: 'hr_roster_state_enum',
      enum: ['draft', 'published', 'cancelled'],
      default: 'draft',
    },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['employeeId', 'startDate'] },
    { columns: ['shiftId'] },
    { columns: ['state'] },
  ]
}
