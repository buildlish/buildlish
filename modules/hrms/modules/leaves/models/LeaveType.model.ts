import { BaseModel, Model } from '@buildlish/core'

/**
 * Leave Type — the *category* (Annual, Sick, Maternity, Hajj, Bereavement).
 * Drives:
 *   - allocation policy (accrual rate, max days, carryover)
 *   - paid vs unpaid
 *   - whether a medical certificate / attachment is required
 *   - whether the request needs manager and/or HR approval
 */
@Model({
  tableName: 'hr_leave_types',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LeaveType extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 60, unique: true },
    description: { type: 'text' },

    category: {
      type: 'enum',
      enumName: 'hr_leave_type_category_enum',
      enum: ['annual', 'sick', 'casual', 'maternity', 'paternity', 'bereavement', 'religious', 'unpaid', 'compensatory', 'other'],
      default: 'annual',
    },

    // Paid vs unpaid
    isPaid: { type: 'boolean', default: true },
    payrollCode: { type: 'string', length: 60 },                           // maps to SalaryComponent for unpaid deductions

    // Allocation policy
    allocationMode: {
      type: 'enum',
      enumName: 'hr_leave_type_allocation_mode_enum',
      enum: ['fixed', 'accrual', 'unlimited', 'on_demand'],
      default: 'fixed',
    },
    defaultAnnualDays: { type: 'decimal', precision: 6, scale: 2, default: '0' },
    accrualPerMonth: { type: 'decimal', precision: 6, scale: 3, default: '0' },     // when allocationMode='accrual'
    maxCarryoverDays: { type: 'decimal', precision: 6, scale: 2, default: '0' },
    maxConsecutiveDays: { type: 'integer' },

    // Counting rules
    countWeekends: { type: 'boolean', default: false },
    countPublicHolidays: { type: 'boolean', default: false },
    allowHalfDay: { type: 'boolean', default: true },
    allowHourly: { type: 'boolean', default: false },

    // Workflow
    requiresAttachment: { type: 'boolean', default: false },               // medical cert, etc.
    requiresManagerApproval: { type: 'boolean', default: true },
    requiresHrApproval: { type: 'boolean', default: false },
    autoApprove: { type: 'boolean', default: false },
    minNoticeDays: { type: 'integer', default: 0 },                        // must apply N days in advance

    // Gender / eligibility restrictions
    allowedGenders: { type: 'jsonb' },                                     // ['female'] for maternity, etc.
    minTenureMonths: { type: 'integer', default: 0 },

    color: { type: 'string', length: 20 },
    icon: { type: 'string', length: 60 },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },

    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['category'] },
  ]
}
