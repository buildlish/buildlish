import { BaseModel, Model } from '@buildlish/core'

/**
 * HR settings — org-wide configuration singleton. ERPNext has a flat
 * `hr_settings` doctype where each new setting requires a schema
 * migration. We keep the high-cardinality stable fields as columns and
 * push everything else into typed jsonb groups (`leavePolicy`,
 * `payrollPolicy`, `recruitmentPolicy`, `complianceSettings`,
 * `customSettings`) so the surface can grow without DB churn.
 *
 * Multi-tenant aware: one row per company. The first row per company
 * is auto-seeded with sensible defaults on module init.
 */
@Model({
  tableName: 'hr_settings',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class HrSettings extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' } },
    isDefault: { type: 'boolean', default: true },

    employeeCodePrefix: { type: 'string', length: 30, default: 'EMP' },
    employeeCodePadding: { type: 'integer', default: 5 },
    employeeCodeNextSeq: { type: 'integer', default: 1 },

    fiscalYearStart: { type: 'string', length: 5, default: '04-01' },
    leaveYearStart: { type: 'string', length: 5, default: '01-01' },
    workWeekStartDay: {
      type: 'enum',
      enumName: 'hr_settings_workweek_start_enum',
      enum: ['sunday', 'monday', 'saturday', 'tuesday', 'wednesday', 'thursday', 'friday'],
      default: 'monday',
    },
    defaultWorkingDaysPerWeek: { type: 'integer', default: 5 },
    defaultDailyWorkingHours: { type: 'decimal', precision: 5, scale: 2, default: '8' },
    weekendDays: { type: 'jsonb' },
    defaultHolidayListCode: { type: 'string', length: 100 },

    defaultManagerApproval: { type: 'boolean', default: true },
    defaultHrApproval: { type: 'boolean', default: true },
    skipApprovalForGradeBelow: { type: 'integer' },

    leavePolicy: { type: 'jsonb' },
    attendancePolicy: { type: 'jsonb' },
    payrollPolicy: { type: 'jsonb' },
    recruitmentPolicy: { type: 'jsonb' },
    onboardingPolicy: { type: 'jsonb' },
    performancePolicy: { type: 'jsonb' },
    expensePolicy: { type: 'jsonb' },
    documentRetentionPolicy: { type: 'jsonb' },
    complianceSettings: { type: 'jsonb' },

    notificationDefaults: { type: 'jsonb' },
    selfServiceEnabled: { type: 'boolean', default: true },
    managerSelfServiceEnabled: { type: 'boolean', default: true },
    allowExternalCalendar: { type: 'boolean', default: false },

    storageBucketUrl: { type: 'string', length: 500 },
    esignDefaultProvider: {
      type: 'enum',
      enumName: 'hr_settings_esign_provider_enum',
      enum: ['none', 'docusign', 'dropbox_sign', 'adobe', 'native', 'manual_paper'],
      default: 'native',
    },
    backgroundCheckProvider: { type: 'string', length: 100 },
    payrollProcessor: { type: 'string', length: 100 },
    learningLmsProvider: { type: 'string', length: 100 },

    countryDefaults: { type: 'jsonb' },
    timezone: { type: 'string', length: 60, default: 'UTC' },
    defaultCurrencyCode: { type: 'string', length: 10, default: 'USD' },
    defaultLanguage: { type: 'string', length: 10, default: 'en_US' },

    customSettings: { type: 'jsonb' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['companyId'] },
    { columns: ['isDefault'] },
  ]
}
