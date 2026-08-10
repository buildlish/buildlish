import { BaseModel, Model } from '@buildlish/core'

/**
 * EmployeeShiftPreference — how an employee wants to be scheduled.
 * Feeds the shift auto-scheduler skill: the recommender treats these
 * as soft constraints (violate → assignment score penalty) rather than
 * hard blockers, so a truly urgent gap can still fall on an unwilling
 * employee with a visible penalty on the recommendation card.
 *
 * Rows are versioned by `effectiveFrom` — an employee updates their
 * availability by inserting a new row, we never mutate history.
 */
@Model({
  tableName: 'hr_employee_shift_preferences',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'An employee\'s scheduling preferences: preferred/avoided shifts, max nights per week, weekly rest day. Consumed by the shift auto-scheduler skill.',
    module: 'hrms.attendance',
    nameField: 'employeeId',
    summaryFields: ['employeeId', 'preferredShiftIds', 'maxNightsPerWeek', 'preferredRestDay'],
  },
})
export class EmployeeShiftPreference extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },
    effectiveFrom: { type: 'date', required: true },
    effectiveTo: { type: 'date' },

    // Preference lists — free-shape jsonb arrays of shift ids or codes
    preferredShiftIds: { type: 'jsonb', help: 'Array of hr_shifts.id the employee prefers.' },
    avoidedShiftIds: { type: 'jsonb', help: 'Array of hr_shifts.id the employee wants to avoid.' },
    preferredBranchIds: { type: 'jsonb' },

    // Capacity
    minHoursPerWeek: { type: 'decimal', precision: 6, scale: 2 },
    maxHoursPerWeek: { type: 'decimal', precision: 6, scale: 2 },
    maxNightsPerWeek: { type: 'integer' },
    maxConsecutiveDays: { type: 'integer' },
    maxWeekendsPerMonth: { type: 'integer' },

    // Regular unavailability
    preferredRestDay: {
      type: 'enum',
      enumName: 'hr_shift_pref_rest_day_enum',
      enum: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun', 'flexible'],
    },
    unavailableWeekdaysMask: { type: 'integer', help: 'Bitmask: 1=Mon, 2=Tue, 4=Wed, 8=Thu, 16=Fri, 32=Sat, 64=Sun.' },
    unavailableTimeWindows: { type: 'jsonb', help: 'Array of {weekday, startTime, endTime} soft-blocks (e.g. school run 08:00-09:00).' },
    blackoutDateRanges: { type: 'jsonb', help: 'Array of {startDate, endDate, reason} — approved advance blackouts.' },

    // Overtime + weekend + holiday preferences
    willingWeekendOvertime: { type: 'boolean', default: false },
    willingPublicHolidayOvertime: { type: 'boolean', default: false },
    willingLastMinuteCall: { type: 'boolean', default: false },
    willingCrossBranchCoverage: { type: 'boolean', default: false },

    // Physical + location constraints
    homeCity: { type: 'string', length: 100 },
    homeCountryCode: { type: 'string', length: 5 },
    maxCommuteMinutes: { type: 'integer' },
    hasReliableTransport: { type: 'boolean', default: true },

    // Skills / role tags — used by recommender to match shift needs
    skillTags: { type: 'jsonb' },
    certifiedForShifts: { type: 'jsonb' },
    languagesSpoken: { type: 'jsonb' },

    // Compliance flags
    isMinor: { type: 'boolean', default: false },
    isPregnant: { type: 'boolean', default: false },
    hasBreastfeedingBreaks: { type: 'boolean', default: false },
    hasNightWorkExemption: { type: 'boolean', default: false },
    hasReducedHoursDoctorNote: { type: 'boolean', default: false },
    hasDisabilityAccommodation: { type: 'boolean', default: false },
    accommodationNotes: { type: 'text' },

    // Self-declared availability score — used as tie-breaker
    availabilityScore: { type: 'decimal', precision: 4, scale: 2, default: 50, help: '0..100 employee-declared willingness.' },

    notes: { type: 'text' },
    state: {
      type: 'enum',
      enumName: 'hr_shift_pref_state_enum',
      enum: ['active', 'superseded', 'archived'],
      default: 'active',
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['employeeId', 'effectiveFrom'] },
    { columns: ['branchId'] },
    { columns: ['state'] },
  ]
}
