/**
 * Country localization registry — data, not modules.
 *
 * Odoo ships a separate Python module per country (l10n_sa, l10n_ae, …
 * 461 modules total). We model each country as a single row in this
 * data file. The `apply_localization` provisioning step reads from here
 * and writes the resolved values onto company / payroll / accounting
 * settings.
 *
 * Adding a new country = adding one entry below + (optionally) a tax
 * slab seed. No module work, no rebuild, no migration.
 *
 * Extension points (each is a string code resolved at run time, not a
 * hard reference):
 *   - `einvoicingScheme`  → adapter registered in operations.shipping
 *                            or finance.einvoicing
 *   - `payrollTaxEngine`  → IncomeTaxSlab seed loaded by hrms.payroll
 *   - `bankImporter`      → adapter in accounting.banking
 *   - `chartOfAccounts`   → JSON template loaded by accounting on
 *                            first company creation
 */

export interface Localization {
  countryCode: string                  // ISO 3166-1 alpha-2
  countryName: string
  currency: string                     // ISO 4217
  locale: string                       // BCP-47
  textDirection: 'ltr' | 'rtl'
  calendar: 'gregorian' | 'hijri' | 'persian' | 'thai' | 'ethiopian'
  timezone: string                     // primary IANA zone
  vatRate: number                      // 0.15 = 15%
  vatLabel: string                     // 'VAT' | 'GST' | 'Sales Tax'
  einvoicingScheme: string | null      // 'zatca' | 'peppol' | 'fatturapa' | null
  payrollTaxEngine: string | null      // matches IncomeTaxSlab.engineCode
  bankImporter: string | null          // 'sa_sama' | 'us_plaid' | 'eu_psd2'
  chartOfAccounts: string              // 'ksa_basic' | 'us_gaap' | 'ifrs_basic'
  fiscalYearStartMonth: number         // 1..12
  weekStartsOn: 0 | 1 | 6              // 0=Sun, 1=Mon, 6=Sat
  weekendDays: Array<0 | 1 | 2 | 3 | 4 | 5 | 6>
  /** Country phone prefix without '+', e.g. '966'. */
  phonePrefix: string
  /** National-ID label shown on Employee form. */
  nationalIdLabel: string
  /** Country-specific HR/payroll rules. */
  payrollNotes?: {
    socialSecurityCode?: string        // 'GOSI' | 'EOBI' | 'FICA' | 'PAYE'
    gratuityRule?: string              // 'ksa_2019' | 'uae_2021' | null
    minWageMonthly?: number
    standardWorkingHoursPerWeek?: number
  }
}

/**
 * One row per supported country. Order is rough by usage in GCC + APAC
 * + western markets — add freely; nothing here is order-dependent.
 */
export const LOCALIZATIONS: Localization[] = [
  {
    countryCode: 'SA',
    countryName: 'Saudi Arabia',
    currency: 'SAR',
    locale: 'ar_SA',
    textDirection: 'rtl',
    calendar: 'hijri',
    timezone: 'Asia/Riyadh',
    vatRate: 0.15,
    vatLabel: 'VAT',
    einvoicingScheme: 'zatca',
    payrollTaxEngine: 'ksa_gosi',
    bankImporter: 'sa_sama',
    chartOfAccounts: 'ksa_basic',
    fiscalYearStartMonth: 1,
    weekStartsOn: 0,
    weekendDays: [5, 6],
    phonePrefix: '966',
    nationalIdLabel: 'Iqama / National ID',
    payrollNotes: {
      socialSecurityCode: 'GOSI',
      gratuityRule: 'ksa_2019',
      minWageMonthly: 4000,
      standardWorkingHoursPerWeek: 48,
    },
  },
  {
    countryCode: 'AE',
    countryName: 'United Arab Emirates',
    currency: 'AED',
    locale: 'ar_AE',
    textDirection: 'rtl',
    calendar: 'gregorian',
    timezone: 'Asia/Dubai',
    vatRate: 0.05,
    vatLabel: 'VAT',
    einvoicingScheme: 'peppol',
    payrollTaxEngine: null,
    bankImporter: null,
    chartOfAccounts: 'ifrs_basic',
    fiscalYearStartMonth: 1,
    weekStartsOn: 1,
    weekendDays: [5, 6],
    phonePrefix: '971',
    nationalIdLabel: 'Emirates ID',
    payrollNotes: {
      gratuityRule: 'uae_2021',
      standardWorkingHoursPerWeek: 48,
    },
  },
  {
    countryCode: 'KW',
    countryName: 'Kuwait',
    currency: 'KWD',
    locale: 'ar_KW',
    textDirection: 'rtl',
    calendar: 'gregorian',
    timezone: 'Asia/Kuwait',
    vatRate: 0,
    vatLabel: 'VAT',
    einvoicingScheme: null,
    payrollTaxEngine: null,
    bankImporter: null,
    chartOfAccounts: 'ifrs_basic',
    fiscalYearStartMonth: 1,
    weekStartsOn: 0,
    weekendDays: [5, 6],
    phonePrefix: '965',
    nationalIdLabel: 'Civil ID',
  },
  {
    countryCode: 'QA',
    countryName: 'Qatar',
    currency: 'QAR',
    locale: 'ar_QA',
    textDirection: 'rtl',
    calendar: 'gregorian',
    timezone: 'Asia/Qatar',
    vatRate: 0,
    vatLabel: 'VAT',
    einvoicingScheme: null,
    payrollTaxEngine: null,
    bankImporter: null,
    chartOfAccounts: 'ifrs_basic',
    fiscalYearStartMonth: 1,
    weekStartsOn: 0,
    weekendDays: [5, 6],
    phonePrefix: '974',
    nationalIdLabel: 'QID',
  },
  {
    countryCode: 'EG',
    countryName: 'Egypt',
    currency: 'EGP',
    locale: 'ar_EG',
    textDirection: 'rtl',
    calendar: 'gregorian',
    timezone: 'Africa/Cairo',
    vatRate: 0.14,
    vatLabel: 'VAT',
    einvoicingScheme: 'eg_eta',
    payrollTaxEngine: 'eg_progressive',
    bankImporter: null,
    chartOfAccounts: 'ifrs_basic',
    fiscalYearStartMonth: 7,
    weekStartsOn: 0,
    weekendDays: [5, 6],
    phonePrefix: '20',
    nationalIdLabel: 'National ID',
  },
  {
    countryCode: 'US',
    countryName: 'United States',
    currency: 'USD',
    locale: 'en_US',
    textDirection: 'ltr',
    calendar: 'gregorian',
    timezone: 'America/New_York',
    vatRate: 0,                                          // varies by state — modeled per-jurisdiction in tax engine
    vatLabel: 'Sales Tax',
    einvoicingScheme: null,
    payrollTaxEngine: 'us_federal',
    bankImporter: 'us_plaid',
    chartOfAccounts: 'us_gaap',
    fiscalYearStartMonth: 1,
    weekStartsOn: 0,
    weekendDays: [0, 6],
    phonePrefix: '1',
    nationalIdLabel: 'SSN',
    payrollNotes: {
      socialSecurityCode: 'FICA',
      standardWorkingHoursPerWeek: 40,
    },
  },
  {
    countryCode: 'GB',
    countryName: 'United Kingdom',
    currency: 'GBP',
    locale: 'en_GB',
    textDirection: 'ltr',
    calendar: 'gregorian',
    timezone: 'Europe/London',
    vatRate: 0.20,
    vatLabel: 'VAT',
    einvoicingScheme: 'peppol',
    payrollTaxEngine: 'uk_paye',
    bankImporter: 'eu_psd2',
    chartOfAccounts: 'uk_uksat',
    fiscalYearStartMonth: 4,
    weekStartsOn: 1,
    weekendDays: [0, 6],
    phonePrefix: '44',
    nationalIdLabel: 'NI Number',
    payrollNotes: {
      socialSecurityCode: 'PAYE',
      standardWorkingHoursPerWeek: 37.5,
    },
  },
  {
    countryCode: 'IN',
    countryName: 'India',
    currency: 'INR',
    locale: 'en_IN',
    textDirection: 'ltr',
    calendar: 'gregorian',
    timezone: 'Asia/Kolkata',
    vatRate: 0.18,
    vatLabel: 'GST',
    einvoicingScheme: 'in_gstn',
    payrollTaxEngine: 'in_progressive',
    bankImporter: null,
    chartOfAccounts: 'in_basic',
    fiscalYearStartMonth: 4,
    weekStartsOn: 1,
    weekendDays: [0, 6],
    phonePrefix: '91',
    nationalIdLabel: 'PAN / Aadhaar',
    payrollNotes: {
      socialSecurityCode: 'EPF',
      standardWorkingHoursPerWeek: 48,
    },
  },
  {
    countryCode: 'PK',
    countryName: 'Pakistan',
    currency: 'PKR',
    locale: 'en_PK',
    textDirection: 'ltr',
    calendar: 'gregorian',
    timezone: 'Asia/Karachi',
    vatRate: 0.17,
    vatLabel: 'Sales Tax',
    einvoicingScheme: 'pk_fbr',
    payrollTaxEngine: 'pk_progressive',
    bankImporter: null,
    chartOfAccounts: 'ifrs_basic',
    fiscalYearStartMonth: 7,
    weekStartsOn: 0,
    weekendDays: [0, 6],
    phonePrefix: '92',
    nationalIdLabel: 'CNIC',
    payrollNotes: { socialSecurityCode: 'EOBI', standardWorkingHoursPerWeek: 48 },
  },
  {
    countryCode: 'DE',
    countryName: 'Germany',
    currency: 'EUR',
    locale: 'de_DE',
    textDirection: 'ltr',
    calendar: 'gregorian',
    timezone: 'Europe/Berlin',
    vatRate: 0.19,
    vatLabel: 'MwSt',
    einvoicingScheme: 'xrechnung',
    payrollTaxEngine: 'de_lohnsteuer',
    bankImporter: 'eu_psd2',
    chartOfAccounts: 'de_skr03',
    fiscalYearStartMonth: 1,
    weekStartsOn: 1,
    weekendDays: [0, 6],
    phonePrefix: '49',
    nationalIdLabel: 'Steuer-ID',
  },
  {
    countryCode: 'FR',
    countryName: 'France',
    currency: 'EUR',
    locale: 'fr_FR',
    textDirection: 'ltr',
    calendar: 'gregorian',
    timezone: 'Europe/Paris',
    vatRate: 0.20,
    vatLabel: 'TVA',
    einvoicingScheme: 'factur_x',
    payrollTaxEngine: 'fr_dsn',
    bankImporter: 'eu_psd2',
    chartOfAccounts: 'fr_pcg',
    fiscalYearStartMonth: 1,
    weekStartsOn: 1,
    weekendDays: [0, 6],
    phonePrefix: '33',
    nationalIdLabel: 'N° INSEE',
  },
]

/**
 * Lookup helper. Returns `undefined` for unsupported countries so the
 * caller decides whether to fall back to a generic profile or refuse.
 */
export function getLocalization(countryCode: string): Localization | undefined {
  if (!countryCode) return undefined
  const code = countryCode.toUpperCase()
  return LOCALIZATIONS.find((l) => l.countryCode === code)
}

export const SUPPORTED_COUNTRIES = LOCALIZATIONS.map((l) => l.countryCode)
