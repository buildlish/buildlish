import { BaseModel, Model } from '@buildlish/core'

/**
 * ExpensePolicy — rules for what's allowed and what flags. One policy
 * per category (meals, lodging, travel, mileage…) with role/region
 * overrides and approval routing.
 */
@Model({
  tableName: 'acc_expense_policies',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ExpensePolicy extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    expenseCategory: {
      type: 'enum',
      enumName: 'acc_expense_category_enum',
      enum: ['meals', 'lodging', 'air_travel', 'ground_travel', 'mileage', 'per_diem', 'entertainment', 'office_supplies', 'communications', 'training', 'subscriptions', 'fees', 'gift', 'other'],
      required: true,
    },

    // ─── Caps ───────────────────────────────────────────────────────
    currencyCode: { type: 'string', length: 3 },
    maxPerTransaction: { type: 'decimal', precision: 24, scale: 6 },
    maxPerDay: { type: 'decimal', precision: 24, scale: 6 },
    maxPerTrip: { type: 'decimal', precision: 24, scale: 6 },
    maxPerMonth: { type: 'decimal', precision: 24, scale: 6 },

    // ─── Mileage / per-diem ────────────────────────────────────────
    mileageRatePerKm: { type: 'decimal', precision: 18, scale: 6 },
    perDiemDomestic: { type: 'decimal', precision: 24, scale: 6 },
    perDiemInternational: { type: 'jsonb' },                                                       // {countryCode: amount}

    // ─── Required substantiation ───────────────────────────────────
    receiptRequiredAbove: { type: 'decimal', precision: 24, scale: 6, default: '0' },
    requireBusinessPurpose: { type: 'boolean', default: false },
    requireAttendeesList: { type: 'boolean', default: false },                                     // meals/entertainment
    requireOriginalReceipt: { type: 'boolean', default: false },
    requireBookingReference: { type: 'boolean', default: false },                                  // travel

    // ─── Scope ─────────────────────────────────────────────────────
    appliesToEmployeeGradeIds: { type: 'jsonb' },                                                  // [grade ids] — null = all
    appliesToDepartmentIds: { type: 'jsonb' },
    appliesToCountryCodes: { type: 'jsonb' },
    excludedMerchantPatterns: { type: 'jsonb' },                                                   // e.g. block 'casino', 'liquor'

    // ─── Approval routing ──────────────────────────────────────────
    autoApproveThreshold: { type: 'decimal', precision: 24, scale: 6, default: '0' },              // ≤ this amount auto-approved
    approvalLevels: { type: 'jsonb' },                                                              // [{level:1, threshold:500, approverRoleId}, …]
    requireFinanceReview: { type: 'boolean', default: false },

    // ─── GL defaults ───────────────────────────────────────────────
    defaultExpenseAccountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    defaultTaxId: { type: 'uuid', reference: { table: 'acc_taxes', field: 'id', onDelete: 'SET NULL' } },

    isActive: { type: 'boolean', default: true, required: true },
    effectiveFrom: { type: 'date' },
    effectiveTo: { type: 'date' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['expenseCategory'] },
    { columns: ['isActive'] },
  ]
}
