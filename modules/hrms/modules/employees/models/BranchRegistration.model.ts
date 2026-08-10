import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Branch registration — one row per statutory/governmental
 * registration the branch holds with an authority. Covers every
 * country / every kind of registration a global HR system encounters:
 *
 *   - Tax authority (IRS EIN, HMRC PAYE, Bundeszentralamt für Steuern,
 *     VAT/GST/Sales tax numbers, corporate tax IDs)
 *   - Social security (SSA in US, HMRC NI in UK, DRV in Germany,
 *     GOSI in KSA, MOHRE in UAE, EPF/ESI in India, CPF in Singapore,
 *     Assurance Retraite in France, INSS in Brazil, MSAR in Egypt,
 *     PhilHealth in Philippines, etc.)
 *   - Health / medical insurance schemes
 *   - Workers' comp / occupational injury insurance
 *   - Unemployment insurance
 *   - Pension / provident fund
 *   - Trade / commercial licenses
 *   - Company registration (Companies House, Delaware, GmbH register,
 *     ACRA Singapore, SECP Pakistan, MoCI KSA, Ministry of Economy UAE)
 *   - Data protection registration (ICO UK, DPO EU, NDMC KSA)
 *   - Chamber of commerce
 *   - Import/export license
 *   - Immigration / work permit authority
 *   - Sector-specific licenses (financial regulator, health regulator,
 *     construction license, food safety, aviation, etc.)
 *   - Employer branding / labour ministry registration
 *
 * Every registration has a number, an issuing authority, an issue
 * date, an expiry date (many statutory registrations renew annually),
 * a document, and a renewal reminder cadence.
 */
@Model({
  tableName: 'hr_branch_registrations',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class BranchRegistration extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80, unique: true },
    branchId: { type: 'uuid', required: true, reference: { table: 'hr_branches', field: 'id', onDelete: 'CASCADE' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' } },

    // ─── Kind: FK to seedable catalog (BranchRegistrationKind) ─────
    // The full taxonomy of registrations (GOSI, MOHRE, WPS, EPF, PAYE,
    // GDPR, EIN, VAT, GST, etc.) lives in the seedable
    // `BranchRegistrationKind` catalog so HR can add new kinds via
    // config, not migrations. `registrationCategory` mirrors the kind's
    // category so we can index/filter without a join.
    registrationKindId: { type: 'uuid', required: true, reference: { table: 'hr_branch_registration_kinds', field: 'id', onDelete: 'RESTRICT' } },
    registrationCategory: {
      type: 'enum',
      enumName: 'hr_branch_reg_category_enum',
      enum: ['company_incorporation', 'trade_license', 'tax_authority', 'social_security', 'health_insurance', 'pension_provident', 'unemployment_insurance', 'workers_compensation', 'labour_ministry', 'immigration_work_permit', 'data_protection', 'chamber_of_commerce', 'sector_regulator', 'municipal_local', 'import_export', 'stock_exchange', 'esg_environmental', 'iso_certification', 'nationalisation_quota', 'wage_protection_system', 'gratuity_trust', 'workplace_welfare', 'other'],
      required: true,
    },

    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    // ─── Number + issuing authority ────────────────────────────────
    registrationNumber: { type: 'string', required: true, length: 200 },
    registrationNumberMasked: { type: 'string', length: 200 },
    secondaryReferenceNumber: { type: 'string', length: 200 },
    issuingAuthorityName: { type: 'string', length: 300 },
    issuingAuthorityCode: { type: 'string', length: 100 },
    issuingCountryCode: { type: 'string', length: 5 },
    issuingStateOrProvince: { type: 'string', length: 100 },
    issuingCityOrOffice: { type: 'string', length: 100 },
    authorityWebsite: { type: 'string', length: 500 },

    // ─── Validity ──────────────────────────────────────────────────
    issueDate: { type: 'date' },
    effectiveFrom: { type: 'date' },
    expiryDate: { type: 'date' },
    isLifetimeValid: { type: 'boolean', default: false },
    renewalCadence: {
      type: 'enum',
      enumName: 'hr_branch_reg_renewal_cadence_enum',
      enum: ['annual', 'biennial', 'triennial', 'quinquennial', 'monthly', 'quarterly', 'on_change_only', 'lifetime', 'other'],
    },
    autoRenewalEnabled: { type: 'boolean', default: false },

    // ─── Filing frequency (what the branch owes ONGOING) ───────────
    filingFrequency: {
      type: 'enum',
      enumName: 'hr_branch_reg_filing_freq_enum',
      enum: ['none', 'monthly', 'bimonthly', 'quarterly', 'half_yearly', 'annual', 'event_triggered', 'ad_hoc'],
    },
    nextFilingDueDate: { type: 'date' },
    lastFiledAt: { type: 'date' },
    filingUrl: { type: 'string', length: 500 },

    // ─── Financial magnitudes ──────────────────────────────────────
    employerContributionRatePercent: { type: 'decimal', precision: 6, scale: 3 },
    employeeContributionRatePercent: { type: 'decimal', precision: 6, scale: 3 },
    monthlyCapAmount: { type: 'decimal', precision: 18, scale: 2 },
    annualCapAmount: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },

    // ─── Payroll integration ───────────────────────────────────────
    linkedSalaryComponentId: { type: 'uuid', reference: { table: 'hr_salary_components', field: 'id', onDelete: 'SET NULL' } },
    appearsOnPayslip: { type: 'boolean', default: true },
    glLiabilityAccountCode: { type: 'string', length: 60 },
    glExpenseAccountCode: { type: 'string', length: 60 },

    // ─── Coverage scope ────────────────────────────────────────────
    coversAllEmployees: { type: 'boolean', default: true },
    coversNationalsOnly: { type: 'boolean', default: false },
    coversExpatsOnly: { type: 'boolean', default: false },
    coverageEmploymentTypes: { type: 'jsonb' },
    coverageGradeIds: { type: 'jsonb' },
    coverageDepartmentIds: { type: 'jsonb' },
    excludedEmployeeIds: { type: 'jsonb' },
    coverageNote: { type: 'text' },

    // ─── Document ──────────────────────────────────────────────────
    certificateNumber: { type: 'string', length: 200 },
    certificateUrl: { type: 'string', length: 500 },
    documentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },

    // ─── Contact person at the authority ───────────────────────────
    authorityContactName: { type: 'string', length: 200 },
    authorityContactEmail: { type: 'string', length: 200 },
    authorityContactPhone: { type: 'string', length: 60 },
    accountManagerNote: { type: 'text' },

    // ─── Renewal reminders ─────────────────────────────────────────
    renewalReminderDays: { type: 'integer', default: 60 },
    lastReminderSentAt: { type: 'datetime' },
    reminderCount: { type: 'integer', default: 0 },
    escalateToEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    escalateAfterDays: { type: 'integer' },

    // ─── Compliance status ─────────────────────────────────────────
    isMandatory: { type: 'boolean', default: true },
    isSanctionRisk: { type: 'boolean', default: false },
    lastAuditDate: { type: 'date' },
    lastAuditOutcome: {
      type: 'enum',
      enumName: 'hr_branch_reg_audit_outcome_enum',
      enum: ['clean', 'minor_findings', 'material_findings', 'non_compliant', 'not_audited'],
    },
    lastAuditNote: { type: 'text' },

    state: {
      type: 'enum',
      enumName: 'hr_branch_reg_state_enum',
      enum: ['pending_application', 'in_review', 'active', 'expiring_soon', 'expired', 'suspended', 'revoked', 'renewed', 'archived'],
      default: 'pending_application',
      required: true,
    },
    activatedAt: { type: 'datetime' },
    supersededByRegistrationId: { type: 'uuid', reference: { table: 'hr_branch_registrations', field: 'id', onDelete: 'SET NULL' } },
    privateNotes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['branchId', 'registrationCategory'] },
    { columns: ['registrationKindId'] },
    { columns: ['branchId', 'registrationKindId'] },
    { columns: ['issuingCountryCode'] },
    { columns: ['expiryDate'] },
    { columns: ['nextFilingDueDate'] },
    { columns: ['state'] },
  ]

  static async actionMarkExpired(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r || r.state === 'expired') continue
      await (this as any).update(id, { state: 'expired' })
      eventBus.emit('branch_registration:expired', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} registration(s) marked expired`, type: 'warning' as const }
  }

  static async actionMarkRenewed(ids: string[]) {
    for (const id of ids) {
      const r: any = await (this as any).findById(id)
      if (!r) continue
      await (this as any).update(id, { state: 'renewed' })
      eventBus.emit('branch_registration:renewed', { id, ...r })
    }
    return { effect: 'reload' as const, message: `${ids.length} registration(s) renewed`, type: 'success' as const }
  }
}
