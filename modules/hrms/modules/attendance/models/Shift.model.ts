import { BaseModel, Model } from '@buildlish/core'

/**
 * Shift — a working pattern (Morning 09:00-17:00 Mon-Fri, Night 22:00-06:00).
 * Referenced from EmploymentContract and ShiftRoster.
 */
@Model({
  tableName: 'hr_shifts',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Shift extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    // Daily window (HH:MM, 24h)
    startTime: { type: 'string', length: 5, required: true },              // '09:00'
    endTime: { type: 'string', length: 5, required: true },                // '17:00'
    crossesMidnight: { type: 'boolean', default: false },                  // night shift wraps

    // Break (unpaid)
    breakMinutes: { type: 'integer', default: 60 },
    paidBreakMinutes: { type: 'integer', default: 0 },

    // Which weekdays the shift runs (bitmask: 1=Mon … 64=Sun)
    workDaysMask: { type: 'integer', default: 31 },                        // 11111 = Mon-Fri

    // Tolerance window for late detection (minutes)
    lateGraceMinutes: { type: 'integer', default: 10 },
    earlyDepartureGraceMinutes: { type: 'integer', default: 10 },

    // Overtime policy
    overtimeAfterMinutes: { type: 'integer', default: 0 },                 // minutes past endTime that count as OT
    overtimeMultiplier: { type: 'decimal', precision: 5, scale: 3, default: '1.500' },

    timezone: { type: 'string', length: 60 },                              // 'Asia/Riyadh'
    color: { type: 'string', length: 20 },
    isActive: { type: 'boolean', default: true },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
  ]
}
