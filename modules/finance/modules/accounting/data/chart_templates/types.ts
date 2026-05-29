/**
 * Chart-of-accounts template shape.
 *
 *   ChartTemplate.accounts   — flat list of {code, name, typeCode, parentCode?, reconcile?}
 *   ChartTemplate.purposes   — bindings: purpose code → account code
 *   ChartTemplate.journals   — default journals + which purpose drives the default debit/credit account
 *   ChartTemplate.taxes      — country-specific tax setup
 *   ChartTemplate.fiscalYear — fiscal year start month (1-12) + period length
 */
export interface ChartAccount {
  code: string
  name: string
  /** AccountType.code — must match a row in account_types seed */
  typeCode: string
  /** Parent account code (for hierarchy) */
  parentCode?: string
  /** True for grouping nodes (no postings allowed) */
  isGroup?: boolean
  /** True for AR/AP-style accounts that need reconciliation */
  reconcile?: boolean
  /** Currency override (null = company currency) */
  currencyCode?: string
  tags?: string[]
}

export interface ChartJournal {
  code: string
  name: string
  type: 'sale' | 'purchase' | 'cash' | 'bank' | 'general' | 'stock' | 'tax' | 'opening'
  sequencePrefix?: string
  defaultDebitPurpose?: string
  defaultCreditPurpose?: string
  /** Bank/cash journals only */
  currencyCode?: string
}

export interface ChartTaxRow {
  code: string
  name: string
  typeUse: 'sale' | 'purchase' | 'none'
  computation: 'percent_of_price' | 'percent_of_price_tax_incl' | 'fixed' | 'formula'
  amount: number
  countryCode?: string
  /** Purpose to use for the tax account (e.g. 'output_tax' / 'input_tax') */
  taxAccountPurpose?: string
  refundAccountPurpose?: string
  sequence?: number
  includeInBase?: boolean
}

export interface ChartFiscalYear {
  /** 1-12 — start month of fiscal year (e.g. 1 for calendar, 4 for UK, 10 for US federal) */
  startMonth: number
  periodLength: 'monthly' | 'quarterly'
}

export interface ChartTemplate {
  code: string
  name: string
  country: string
  currency: string
  description: string

  accounts: ChartAccount[]
  /** Map: purpose code → account code in this chart */
  purposes: Record<string, string>
  journals: ChartJournal[]
  taxes: ChartTaxRow[]
  fiscalYear: ChartFiscalYear
}
