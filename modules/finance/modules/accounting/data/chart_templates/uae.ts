import type { ChartTemplate } from './types'

/**
 * United Arab Emirates — IFRS-aligned chart with FTA VAT 5% structure
 * and corporate-tax (9%) account for 2024+ filings.
 */
export const uaeChart: ChartTemplate = {
  code: 'uae',
  name: 'United Arab Emirates (IFRS — FTA VAT)',
  country: 'AE',
  currency: 'AED',
  description: 'UAE IFRS-aligned chart with FTA VAT 5% and corporate-tax 9% support.',

  accounts: [
    // 1xxx ASSETS
    { code: '1000', name: 'Assets',                              typeCode: 'asset_current',     isGroup: true },
    { code: '1010', name: 'Petty Cash',                          typeCode: 'asset_cash',        parentCode: '1000' },
    { code: '1020', name: 'Operating Bank Account — AED',        typeCode: 'asset_bank',        parentCode: '1000' },
    { code: '1030', name: 'Operating Bank Account — USD',        typeCode: 'asset_bank',        parentCode: '1000', currencyCode: 'USD' },
    { code: '1040', name: 'Payroll Bank Account',                typeCode: 'asset_bank',        parentCode: '1000' },
    { code: '1099', name: 'Bank Suspense',                       typeCode: 'asset_current',     parentCode: '1000' },
    { code: '1200', name: 'Accounts Receivable',                 typeCode: 'asset_receivable',  parentCode: '1000', reconcile: true },
    { code: '1210', name: 'Allowance for Doubtful AR',           typeCode: 'asset_receivable',  parentCode: '1000' },
    { code: '1300', name: 'Inventory',                           typeCode: 'asset_inventory',   parentCode: '1000' },
    { code: '1310', name: 'Inventory In Transit',                typeCode: 'asset_inventory',   parentCode: '1000' },
    { code: '1400', name: 'Prepaid Expenses',                    typeCode: 'asset_prepayment',  parentCode: '1000' },
    { code: '1450', name: 'Input VAT 5%',                        typeCode: 'asset_tax_recvbl',  parentCode: '1000' },
    { code: '1500', name: 'Vendor Advances',                     typeCode: 'asset_current',     parentCode: '1000', reconcile: true },
    { code: '1600', name: 'Fixed Assets',                        typeCode: 'asset_fixed',       isGroup: true },
    { code: '1610', name: 'Land',                                typeCode: 'asset_fixed',       parentCode: '1600' },
    { code: '1620', name: 'Buildings',                           typeCode: 'asset_fixed',       parentCode: '1600' },
    { code: '1625', name: 'Buildings — Accum. Depreciation',     typeCode: 'asset_depreciation', parentCode: '1600' },
    { code: '1630', name: 'Equipment',                           typeCode: 'asset_fixed',       parentCode: '1600' },
    { code: '1635', name: 'Equipment — Accum. Depreciation',     typeCode: 'asset_depreciation', parentCode: '1600' },
    { code: '1640', name: 'Vehicles',                            typeCode: 'asset_fixed',       parentCode: '1600' },
    { code: '1645', name: 'Vehicles — Accum. Depreciation',      typeCode: 'asset_depreciation', parentCode: '1600' },
    { code: '1700', name: 'Intangible Assets',                   typeCode: 'asset_intangible',  parentCode: '1000' },

    // 2xxx LIABILITIES
    { code: '2000', name: 'Liabilities',                         typeCode: 'liability_current', isGroup: true },
    { code: '2100', name: 'Accounts Payable',                    typeCode: 'liability_payable', parentCode: '2000', reconcile: true },
    { code: '2150', name: 'GR/IR Clearing',                      typeCode: 'liability_gr_ir',   parentCode: '2000' },
    { code: '2160', name: 'Customer Advances',                   typeCode: 'liability_deferred', parentCode: '2000', reconcile: true },
    { code: '2200', name: 'Output VAT 5% Payable',               typeCode: 'liability_tax',     parentCode: '2000' },
    { code: '2210', name: 'Net VAT Payable',                     typeCode: 'liability_tax',     parentCode: '2000' },
    { code: '2300', name: 'Payroll Liabilities',                 typeCode: 'liability_payroll', isGroup: true },
    { code: '2310', name: 'Wages Payable',                       typeCode: 'liability_payroll', parentCode: '2300' },
    { code: '2320', name: 'End of Service Gratuity Provision',   typeCode: 'liability_long_term', parentCode: '2000' },
    { code: '2400', name: 'Accrued Liabilities',                 typeCode: 'liability_accrued', parentCode: '2000' },
    { code: '2500', name: 'Deferred Revenue',                    typeCode: 'liability_deferred', parentCode: '2000' },
    { code: '2700', name: 'Long-Term Loans',                     typeCode: 'liability_loans',   parentCode: '2000' },
    { code: '2800', name: 'Corporate Tax Payable (9%)',          typeCode: 'liability_tax',     parentCode: '2000' },

    // 3xxx EQUITY
    { code: '3000', name: 'Equity',                              typeCode: 'equity_capital',    isGroup: true },
    { code: '3010', name: 'Share Capital',                       typeCode: 'equity_capital',    parentCode: '3000' },
    { code: '3020', name: 'Share Premium',                       typeCode: 'equity_capital',    parentCode: '3000' },
    { code: '3100', name: 'Retained Earnings',                   typeCode: 'equity_retained',   parentCode: '3000' },
    { code: '3200', name: 'Current Year Earnings',               typeCode: 'equity_current',    parentCode: '3000' },
    { code: '3300', name: 'Statutory Reserve',                   typeCode: 'equity_other',      parentCode: '3000' },

    // 4xxx REVENUE
    { code: '4000', name: 'Revenue',                             typeCode: 'income_sales',      isGroup: true },
    { code: '4010', name: 'Product Sales',                       typeCode: 'income_sales',      parentCode: '4000' },
    { code: '4020', name: 'Service Revenue',                     typeCode: 'income_service',    parentCode: '4000' },
    { code: '4030', name: 'Subscription Revenue',                typeCode: 'income_service',    parentCode: '4000' },
    { code: '4040', name: 'Shipping Revenue',                    typeCode: 'income_other',      parentCode: '4000' },
    { code: '4090', name: 'Sales Discounts',                     typeCode: 'income_sales',      parentCode: '4000' },
    { code: '4095', name: 'Sales Returns & Allowances',          typeCode: 'income_sales',      parentCode: '4000' },

    // 5xxx COGS
    { code: '5000', name: 'Cost of Sales',                       typeCode: 'expense_cogs',      isGroup: true },
    { code: '5100', name: 'Cost of Goods Sold',                  typeCode: 'expense_cogs',      parentCode: '5000' },
    { code: '5110', name: 'Inbound Freight',                     typeCode: 'expense_cogs',      parentCode: '5000' },
    { code: '5120', name: 'Customs Duty',                        typeCode: 'expense_cogs',      parentCode: '5000' },
    { code: '5190', name: 'Inventory Shrinkage',                 typeCode: 'expense_inv_loss',  parentCode: '5000' },
    { code: '5195', name: 'Purchase Price Variance',             typeCode: 'expense_cogs',      parentCode: '5000' },

    // 6xxx OPERATING EXPENSES
    { code: '6000', name: 'Operating Expenses',                  typeCode: 'expense_other',     isGroup: true },
    { code: '6010', name: 'Wages & Salaries',                    typeCode: 'expense_payroll',   parentCode: '6000' },
    { code: '6020', name: 'Employee Benefits',                   typeCode: 'expense_payroll',   parentCode: '6000' },
    { code: '6040', name: 'End of Service Provision',            typeCode: 'expense_payroll',   parentCode: '6000' },
    { code: '6100', name: 'Rent',                                typeCode: 'expense_rent',      parentCode: '6000' },
    { code: '6110', name: 'Utilities (DEWA/ADDC)',               typeCode: 'expense_utilities', parentCode: '6000' },
    { code: '6120', name: 'Telecom (Etisalat/du)',               typeCode: 'expense_utilities', parentCode: '6000' },
    { code: '6200', name: 'Marketing & Advertising',             typeCode: 'expense_marketing', parentCode: '6000' },
    { code: '6210', name: 'Travel & Entertainment',              typeCode: 'expense_travel',    parentCode: '6000' },
    { code: '6300', name: 'Office Supplies',                     typeCode: 'expense_other',     parentCode: '6000' },
    { code: '6310', name: 'Software & Subscriptions',            typeCode: 'expense_other',     parentCode: '6000' },
    { code: '6400', name: 'Professional Services',               typeCode: 'expense_prof',      parentCode: '6000' },
    { code: '6500', name: 'Insurance',                           typeCode: 'expense_other',     parentCode: '6000' },
    { code: '6510', name: 'Repairs & Maintenance',               typeCode: 'expense_other',     parentCode: '6000' },
    { code: '6600', name: 'Bank Fees',                           typeCode: 'expense_bank_fees', parentCode: '6000' },
    { code: '6700', name: 'Depreciation Expense',                typeCode: 'expense_depreciation', parentCode: '6000' },
    { code: '6900', name: 'Other Operating Expense',             typeCode: 'expense_other',     parentCode: '6000' },

    // 7xxx OTHER I/E
    { code: '7000', name: 'Other Income / Expense',              typeCode: 'income_other',      isGroup: true },
    { code: '7010', name: 'Interest Income',                     typeCode: 'income_interest',   parentCode: '7000' },
    { code: '7100', name: 'Interest Expense',                    typeCode: 'expense_interest',  parentCode: '7000' },
    { code: '7200', name: 'Realised FX Gain',                    typeCode: 'income_fx_gain',    parentCode: '7000' },
    { code: '7210', name: 'Realised FX Loss',                    typeCode: 'expense_fx_loss',   parentCode: '7000' },
    { code: '7220', name: 'Unrealised FX Gain',                  typeCode: 'income_fx_gain',    parentCode: '7000' },
    { code: '7230', name: 'Unrealised FX Loss',                  typeCode: 'expense_fx_loss',   parentCode: '7000' },
    { code: '7900', name: 'Bad Debt Expense',                    typeCode: 'expense_other',     parentCode: '7000' },

    // 8xxx CORPORATE TAX
    { code: '8000', name: 'Corporate Tax Expense (9%)',          typeCode: 'expense_tax',       parentCode: '7000' },

    // 9xxx ROUNDING / MEMO
    { code: '9100', name: 'Rounding Gain',                       typeCode: 'income_other',      parentCode: '7000' },
    { code: '9110', name: 'Rounding Loss',                       typeCode: 'expense_other',     parentCode: '6000' },
  ],

  purposes: {
    ar: '1200', ar_advances: '2160', ar_writeoff: '7900', ap: '2100', ap_advances: '1500', gr_ir: '2150',
    cash: '1010', bank: '1020', bank_savings: '1030', bank_payroll: '1040', suspense: '1099',
    inventory: '1300', inventory_in_transit: '1310', inventory_loss: '5190',
    cogs: '5100', cogs_freight: '5110', cogs_duty: '5120', purchase_pricediff: '5195',
    sales_revenue: '4010', service_revenue: '4020', subscription_revenue: '4030',
    other_revenue: '4040', shipping_revenue: '4040', sales_discount: '4090', sales_returns: '4095',
    output_tax: '2200', input_tax: '1450', tax_payable: '2800', tax_expense: '8000',
    fx_gain: '7200', fx_loss: '7210', fx_unrealised_gain: '7220', fx_unrealised_loss: '7230',
    payroll_wages: '6010', payroll_benefits: '6020', payroll_payable: '2310',
    fixed_assets: '1600', accum_depreciation: '1625', depreciation_expense: '6700', intangibles: '1700',
    expense_rent: '6100', expense_utilities: '6110', expense_telecom: '6120',
    expense_marketing: '6200', expense_travel: '6210', expense_office: '6300',
    expense_software: '6310', expense_professional: '6400', expense_insurance: '6500',
    expense_repairs: '6510', expense_bank_fees: '6600', expense_interest: '7100', expense_other: '6900',
    income_interest: '7010', equity_capital: '3010', equity_retained: '3100',
    rounding_gain: '9100', rounding_loss: '9110',
  },

  journals: [
    { code: 'SAL', name: 'Sales',         type: 'sale',     sequencePrefix: 'SAL/', defaultCreditPurpose: 'sales_revenue', defaultDebitPurpose: 'ar' },
    { code: 'PUR', name: 'Purchase',      type: 'purchase', sequencePrefix: 'PUR/', defaultDebitPurpose: 'inventory', defaultCreditPurpose: 'ap' },
    { code: 'BNK-AED', name: 'Bank — AED', type: 'bank',    sequencePrefix: 'BNK/', currencyCode: 'AED' },
    { code: 'BNK-USD', name: 'Bank — USD', type: 'bank',    sequencePrefix: 'BNKU/', currencyCode: 'USD' },
    { code: 'CSH', name: 'Cash',           type: 'cash',    sequencePrefix: 'CSH/', currencyCode: 'AED' },
    { code: 'STK', name: 'Stock',          type: 'stock',   sequencePrefix: 'STK/', defaultDebitPurpose: 'cogs', defaultCreditPurpose: 'inventory' },
    { code: 'GEN', name: 'General',        type: 'general', sequencePrefix: 'GEN/' },
    { code: 'OPN', name: 'Opening',        type: 'opening', sequencePrefix: 'OPN/' },
    { code: 'TAX', name: 'VAT Returns',    type: 'tax',     sequencePrefix: 'TAX/' },
  ],

  taxes: [
    { code: 'ae_vat_5',          name: 'VAT 5% — Standard',         typeUse: 'sale',     computation: 'percent_of_price', amount: 5, countryCode: 'AE', taxAccountPurpose: 'output_tax', sequence: 10 },
    { code: 'ae_vat_5_incl',     name: 'VAT 5% — Tax Inclusive',    typeUse: 'sale',     computation: 'percent_of_price_tax_incl', amount: 5, countryCode: 'AE', taxAccountPurpose: 'output_tax', sequence: 15 },
    { code: 'ae_vat_0',          name: 'VAT 0% — Zero-Rated Export', typeUse: 'sale',    computation: 'percent_of_price', amount: 0, countryCode: 'AE', taxAccountPurpose: 'output_tax', sequence: 20 },
    { code: 'ae_vat_exempt',     name: 'VAT Exempt',                 typeUse: 'sale',     computation: 'percent_of_price', amount: 0, countryCode: 'AE', taxAccountPurpose: 'output_tax', sequence: 30 },
    { code: 'ae_vat_designated_zone', name: 'Designated Zone (Out of Scope)', typeUse: 'sale', computation: 'percent_of_price', amount: 0, countryCode: 'AE', taxAccountPurpose: 'output_tax', sequence: 40 },
    { code: 'ae_vat_5_purchase', name: 'Input VAT 5%',              typeUse: 'purchase', computation: 'percent_of_price', amount: 5, countryCode: 'AE', taxAccountPurpose: 'input_tax', sequence: 50 },
    { code: 'ae_vat_rcm',        name: 'VAT Reverse Charge (Imports 5%)', typeUse: 'purchase', computation: 'percent_of_price', amount: 5, countryCode: 'AE', taxAccountPurpose: 'input_tax', sequence: 60 },
  ],

  fiscalYear: { startMonth: 1, periodLength: 'monthly' },
}
