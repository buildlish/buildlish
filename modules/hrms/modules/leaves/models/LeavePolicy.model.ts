import { BaseModel, Model } from '@buildlish/core'

/**
 * Leave policy — a bundle of (leave type, days, accrual rule, carry
 * forward rule). One policy lists many leave types via the
 * `entitlements` jsonb so an org with 8 leave types doesn't need 8
 * separate child rows just to express "all 8 are part of the standard
 * staff policy".
 *
 * Improvement over ERPNext: ERPNext has `leave_policy_detail` as a
 * separate child doctype with one row per leave type. We pack it as
 * jsonb because the cardinality is tiny (typically 4-10 types) and it
 * lets the policy form be a single screen.
 */
@Model({
  tableName: 'hr_leave_policies',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class LeavePolicy extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },
    countryCode: { type: 'string', length: 5 },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },

    appliesToEmploymentTypes: { type: 'jsonb' },
    appliesToGradeIds: { type: 'jsonb' },
    appliesToCountries: { type: 'jsonb' },
    eligibilityRule: { type: 'text' },

    effectiveFrom: { type: 'date' },
    effectiveTo: { type: 'date' },

    entitlements: { type: 'jsonb' },

    accrualMode: {
      type: 'enum',
      enumName: 'hr_leave_policy_accrual_mode_enum',
      enum: ['upfront_annual', 'pro_rata_monthly', 'pro_rata_quarterly', 'pro_rata_daily', 'work_anniversary', 'fiscal_year_start', 'custom'],
      default: 'pro_rata_monthly',
    },
    carryForwardMode: {
      type: 'enum',
      enumName: 'hr_leave_policy_cf_mode_enum',
      enum: ['none', 'capped_carry', 'unlimited_carry', 'auto_encash', 'lapse', 'configurable_per_type'],
      default: 'capped_carry',
    },
    maxCarryForwardDays: { type: 'decimal', precision: 8, scale: 2 },
    carryForwardExpiryMonths: { type: 'integer' },

    allowEncashment: { type: 'boolean', default: false },
    maxEncashmentDaysPerYear: { type: 'decimal', precision: 8, scale: 2 },
    encashmentFormula: { type: 'text' },

    weekendIsHolidayList: { type: 'string', length: 100 },
    includeWeekendsInLeaveDays: { type: 'boolean', default: false },
    includePublicHolidaysInLeaveDays: { type: 'boolean', default: false },

    requireBackup: { type: 'boolean', default: false },
    requireHandoverDoc: { type: 'boolean', default: false },
    maxConsecutiveDays: { type: 'integer' },
    blackoutEnforce: { type: 'boolean', default: true },

    state: {
      type: 'enum',
      enumName: 'hr_leave_policy_state_enum',
      enum: ['draft', 'active', 'archived', 'superseded'],
      default: 'draft',
      required: true,
    },
    version: { type: 'integer', default: 1 },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['companyId'] },
    { columns: ['countryCode'] },
    { columns: ['state'] },
  ]
}
