import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Branch — the country/jurisdiction-level operating entity beneath
 * `Company`. Every payroll run, every governmental registration,
 * every WPS/direct-deposit file, every labour-law policy anchors to
 * a Branch (never directly to Company, which is the top-level
 * commercial/brand entity).
 *
 * Global by design: covers a US LLC, a UK Ltd, a KSA branch office,
 * a German GmbH, a Singapore Pte Ltd, a Kenya subsidiary — same
 * schema, different `countryCode` + `legalEntityKind`.
 *
 * A Branch is where:
 *   - Currency + timezone default
 *   - Labour-law jurisdiction is picked
 *   - Governmental registrations live (`BranchRegistration`)
 *   - Payroll processor + WPS-equivalent bank account is set
 *   - Public holidays + working-week defaults inherit
 *   - Employer-of-record flag is toggled (for contractor / EOR ops)
 *
 * Employees have `branchId` (new FK) as their primary org anchor.
 * `Department` continues to model the functional org and is
 * orthogonal to Branch — one department can span branches.
 */
@Model({
  tableName: 'hr_branches',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Branch extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    localName: { type: 'string', length: 200 },
    tradingName: { type: 'string', length: 200 },
    description: { type: 'text' },
    icon: { type: 'string', length: 60 },
    color: { type: 'string', length: 30 },

    companyId: { type: 'uuid', required: true, reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' } },
    parentBranchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },
    isHeadOffice: { type: 'boolean', default: false },
    isRegionalHq: { type: 'boolean', default: false },

    // ─── Legal identity ─────────────────────────────────────────────
    legalEntityKind: {
      type: 'enum',
      enumName: 'hr_branch_legal_entity_kind_enum',
      enum: ['llc', 'inc_corporation', 'ltd', 'plc', 'private_ltd', 'gmbh', 'sarl', 'sa', 'spa', 'srl', 'pte_ltd', 'sdn_bhd', 'kk', 'ag', 'branch_of_foreign_co', 'representative_office', 'joint_venture', 'partnership', 'sole_proprietorship', 'cooperative', 'ngo_charity', 'government_body', 'trust', 'foundation', 'holding_company', 'other'],
    },
    legalRegisteredName: { type: 'string', length: 300 },
    dateOfIncorporation: { type: 'date' },
    fiscalYearEndMonth: { type: 'integer' },
    fiscalYearEndDay: { type: 'integer' },

    // ─── Location + jurisdiction ────────────────────────────────────
    countryCode: { type: 'string', required: true, length: 5 },
    countryName: { type: 'string', length: 100 },
    stateOrProvince: { type: 'string', length: 200 },
    city: { type: 'string', length: 200 },
    addressLine1: { type: 'string', length: 300 },
    addressLine2: { type: 'string', length: 300 },
    postalCode: { type: 'string', length: 30 },
    geoLatitude: { type: 'decimal', precision: 10, scale: 7 },
    geoLongitude: { type: 'decimal', precision: 10, scale: 7 },
    timezone: { type: 'string', length: 60 },

    // Labour law jurisdiction may differ from country (e.g. multi-state US)
    laborLawJurisdiction: { type: 'string', length: 100 },
    laborLawJurisdictionSubdivision: { type: 'string', length: 100 },
    dataProtectionRegime: {
      type: 'enum',
      enumName: 'hr_branch_data_regime_enum',
      enum: ['gdpr_eu', 'uk_gdpr', 'ccpa_california', 'hipaa_us', 'pipeda_canada', 'lgpd_brazil', 'appi_japan', 'pdpa_singapore', 'popia_south_africa', 'ndpr_nigeria', 'pdpl_ksa', 'pdpa_uae', 'dpdp_india', 'privacy_act_australia', 'other', 'none'],
    },

    // ─── Currency + finance ─────────────────────────────────────────
    currencyCode: { type: 'string', length: 10 },
    currencyId: { type: 'uuid', reference: { table: 'currencies', field: 'id', onDelete: 'SET NULL' } },
    secondaryCurrencyCode: { type: 'string', length: 10 },
    reportingCurrencyCode: { type: 'string', length: 10 },

    // ─── Language ──────────────────────────────────────────────────
    primaryLanguageCode: { type: 'string', length: 10, default: 'en_US' },
    supportedLanguageCodes: { type: 'jsonb' },
    letterheadLanguages: { type: 'jsonb' },

    // ─── Working defaults (override HrSettings global) ─────────────
    workWeekStartDay: {
      type: 'enum',
      enumName: 'hr_branch_week_start_enum',
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
    },
    weeklyOffDays: { type: 'jsonb' },
    workingDaysPerWeek: { type: 'integer' },
    dailyWorkingHours: { type: 'decimal', precision: 5, scale: 2 },
    weeklyWorkingHours: { type: 'decimal', precision: 6, scale: 2 },
    defaultHolidayListCode: { type: 'string', length: 100 },
    defaultLeavePolicyId: { type: 'uuid', reference: { table: 'hr_leave_policies', field: 'id', onDelete: 'SET NULL' } },
    probationDefaultMonths: { type: 'integer' },
    noticePeriodDefaultDays: { type: 'integer' },
    minimumWage: { type: 'decimal', precision: 18, scale: 2 },
    minimumWagePeriod: {
      type: 'enum',
      enumName: 'hr_branch_min_wage_period_enum',
      enum: ['hourly', 'daily', 'weekly', 'monthly', 'annual'],
    },

    // ─── Payroll disbursement ──────────────────────────────────────
    payrollProcessor: { type: 'string', length: 100 },
    payrollFrequency: {
      type: 'enum',
      enumName: 'hr_branch_payroll_freq_enum',
      enum: ['weekly', 'biweekly', 'semi_monthly', 'monthly', 'four_weekly', 'quarterly'],
      default: 'monthly',
    },
    payrollCutoffDay: { type: 'integer' },
    payrollPayDay: { type: 'integer' },
    disbursementBankAccountId: { type: 'uuid' },
    disbursementFileFormat: {
      type: 'enum',
      enumName: 'hr_branch_disbursement_format_enum',
      enum: ['wps_uae', 'wps_ksa', 'wps_qatar', 'wps_bahrain', 'wps_oman', 'wps_kuwait', 'ach_us_nacha', 'sepa_ct_eu', 'sepa_pain001', 'bacs_uk', 'faster_payments_uk', 'chaps_uk', 'rtp_us', 'wire_swift', 'neft_india', 'imps_india', 'rtgs_india', 'zengin_japan', 'giro_singapore', 'iso20022_generic', 'csv_custom', 'excel_custom', 'other'],
    },
    swiftCode: { type: 'string', length: 30 },
    ibanFormatSupported: { type: 'boolean', default: false },
    supportsInstantPayments: { type: 'boolean', default: false },

    // ─── Employer of Record / contractor operations ────────────────
    isEmployerOfRecord: { type: 'boolean', default: false },
    eorProviderName: { type: 'string', length: 200 },
    eorProviderContractRef: { type: 'string', length: 200 },
    supportsGlobalContractorPayments: { type: 'boolean', default: false },

    // ─── Contact + representation ──────────────────────────────────
    countryManagerEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    hrLeadEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    payrollContactEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    legalContactEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    itContactEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    officialPhone: { type: 'string', length: 60 },
    officialEmail: { type: 'string', length: 200 },
    website: { type: 'string', length: 500 },

    // ─── Roll-up counters (refreshed by scheduled job) ─────────────
    headcountActive: { type: 'integer', default: 0 },
    headcountOnLeave: { type: 'integer', default: 0 },
    headcountOnNotice: { type: 'integer', default: 0 },
    contractorCount: { type: 'integer', default: 0 },
    openRequisitionCount: { type: 'integer', default: 0 },
    monthlyPayrollAmount: { type: 'decimal', precision: 18, scale: 2 },
    lastPayrollRunId: { type: 'uuid', reference: { table: 'hr_payroll_runs', field: 'id', onDelete: 'SET NULL' } },
    lastPayrollRunAt: { type: 'datetime' },

    // ─── Statutory calendar reminders ──────────────────────────────
    nextStatutoryFilingDate: { type: 'date' },
    nextAuditDate: { type: 'date' },
    nextRenewalCheckDate: { type: 'date' },

    // ─── Lifecycle ─────────────────────────────────────────────────
    openedDate: { type: 'date' },
    plannedCloseDate: { type: 'date' },
    closedDate: { type: 'date' },
    closureReason: { type: 'string', length: 300 },

    logoUrl: { type: 'string', length: 500 },
    letterheadImageUrl: { type: 'string', length: 500 },
    sequence: { type: 'integer', default: 10 },

    state: {
      type: 'enum',
      enumName: 'hr_branch_state_enum',
      enum: ['draft', 'setup_in_progress', 'active', 'suspended', 'closing', 'closed', 'archived'],
      default: 'draft',
      required: true,
    },
    activatedAt: { type: 'datetime' },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['companyId'] },
    { columns: ['countryCode'] },
    { columns: ['parentBranchId'] },
    { columns: ['state'] },
    { columns: ['isHeadOffice'] },
    { columns: ['legalEntityKind'] },
  ]

  static async actionActivate(ids: string[]) {
    for (const id of ids) {
      const b: any = await (this as any).findById(id)
      if (!b || b.state === 'active') continue
      await (this as any).update(id, { state: 'active', activatedAt: new Date() })
      eventBus.emit('branch:activated', { id, ...b })
    }
    return { effect: 'reload' as const, message: `${ids.length} branch(es) activated`, type: 'success' as const }
  }

  static async actionSuspend(ids: string[]) {
    for (const id of ids) {
      const b: any = await (this as any).findById(id)
      if (!b || b.state === 'suspended') continue
      await (this as any).update(id, { state: 'suspended' })
      eventBus.emit('branch:suspended', { id, ...b })
    }
    return { effect: 'reload' as const, message: `${ids.length} branch(es) suspended`, type: 'warning' as const }
  }

  static async actionClose(ids: string[]) {
    for (const id of ids) {
      const b: any = await (this as any).findById(id)
      if (!b || b.state === 'closed') continue
      await (this as any).update(id, { state: 'closed', closedDate: new Date() })
      eventBus.emit('branch:closed', { id, ...b })
    }
    return { effect: 'reload' as const, message: `${ids.length} branch(es) closed`, type: 'danger' as const }
  }
}
