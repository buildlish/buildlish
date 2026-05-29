import { BaseModel, Model } from '@buildlish/core'

/**
 * Leave Type — vacation, sick, personal, parental, bereavement, jury duty.
 * Defines accrual rate, max balance, and whether unused days carry over.
 */
@Model({
  tableName: 'ts_leave_types',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LeaveType extends BaseModel {
  static schema = {
    id:          { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code:        { type: 'string', required: true, length: 60, unique: true },
    name:        { type: 'string', required: true, length: 100 },
    description: { type: 'text' },
    icon:        { type: 'string', length: 100 },
    color:       { type: 'string', length: 20 },

    // ── Accrual ──
    accrualKind: {
      type: 'enum',
      enumName: 'ts_leave_accrual_kind_enum',
      enum: ['none', 'fixed', 'monthly', 'per_hour_worked', 'anniversary', 'unlimited'],
      default: 'fixed',
      required: true,
    },
    annualDays:      { type: 'decimal', precision: 6, scale: 2 },
    maxBalanceDays:  { type: 'decimal', precision: 6, scale: 2 },
    carryoverDays:   { type: 'decimal', precision: 6, scale: 2 },
    accrualStartsAfterMonths: { type: 'integer', default: 0 },

    // ── Policy ──
    isPaid:             { type: 'boolean', default: true },
    requiresApproval:   { type: 'boolean', default: true },
    requiresAttachment: { type: 'boolean', default: false,
                          help: 'e.g. sick leave > 3 days requires doctor note' },
    minNoticeDays:      { type: 'integer', default: 0 },
    countsAsWorked:     { type: 'boolean', default: true,
                          help: 'If false, hours don\'t count toward billable utilisation' },
    affectsPayroll:     { type: 'boolean', default: true },

    // ── Compliance ──
    countryCode:        { type: 'string', length: 2 },
    countryId:          { type: 'uuid', reference: { table: 'countries', field: 'id', onDelete: 'SET NULL' } },

    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['sequence'] },
  ]
}
