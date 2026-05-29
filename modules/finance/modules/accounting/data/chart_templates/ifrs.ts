import type { ChartTemplate } from './types'

/**
 * Generic IFRS chart — currency-neutral skeleton suitable as a starting
 * point in countries without a built-in template. The tenant can then
 * extend with country-specific tax codes.
 */
export const ifrsChart: ChartTemplate = {
  code: 'ifrs',
  name: 'International (IFRS)',
  country: 'INT',
  currency: 'USD',
  description: 'Generic IFRS-aligned chart for international operations (no tax pre-seeded).',

  accounts: [
    // 1xxx ASSETS
    { code: '1000', name: 'Assets',                       typeCode: 'asset_current',     isGroup: true },
    { code: '1010', name: 'Petty Cash',                   typeCode: 'asset_cash',        parentCode: '1000' },
    { code: '1020', name: 'Bank — Operating',             typeCode: 'asset_bank',        parentCode: '1000' },
    { code: '1099', name: 'Bank Suspense',                typeCode: 'asset_current',     parentCode: '1000' },
    { code: '1200', name: 'Trade Receivables',            typeCode: 'asset_receivable',  parentCode: '1000', reconcile: true },
    { code: '1210', name: 'Allowance for Doubtful Debts', typeCode: 'asset_receivable',  parentCode: '1000' },
    { code: '1300', name: 'Inventories',                  typeCode: 'asset_inventory',   parentCode: '1000' },
    { code: '1310', name: 'Inventory In Transit',         typeCode: 'asset_inventory',   parentCode: '1000' },
    { code: '1400', name: 'Prepayments',                  typeCode: 'asset_prepayment',  parentCode: '1000' },
    { code: '1450', name: 'Recoverable VAT/GST',          typeCode: 'asset_tax_recvbl',  parentCode: '1000' },
    { code: '1500', name: 'Advances to Suppliers',        typeCode: 'asset_current',     parentCode: '1000', reconcile: true },
    { code: '1600', name: 'Property, Plant & Equipment',  typeCode: 'asset_fixed',       isGroup: true },
    { code: '1610', name: 'Land',                         typeCode: 'asset_fixed',       parentCode: '1600' },
    { code: '1620', name: 'Buildings',                    typeCode: 'asset_fixed',       parentCode: '1600' },
    { code: '1625', name: 'Buildings — Accum. Depreciation', typeCode: 'asset_depreciation', parentCode: '1600' },
    { code: '1630', name: 'Equipment',                    typeCode: 'asset_fixed',       parentCode: '1600' },
    { code: '1635', name: 'Equipment — Accum. Depreciation', typeCode: 'asset_depreciation', parentCode: '1600' },
    { code: '1700', name: 'Intangible Assets',            typeCode: 'asset_intangible',  parentCode: '1000' },

    // 2xxx LIABILITIES
    { code: '2000', name: 'Liabilities',                  typeCode: 'liability_current', isGroup: true },
    { code: '2100', name: 'Trade Payables',               typeCode: 'liability_payable', parentCode: '2000', reconcile: true },
    { code: '2150', name: 'GR/IR Clearing',               typeCode: 'liability_gr_ir',   parentCode: '2000' },
    { code: '2160', name: 'Customer Advances',            typeCode: 'liability_deferred', parentCode: '2000', reconcile: true },
    { code: '2200', name: 'Output VAT/GST Payable',       typeCode: 'liability_tax',     parentCode: '2000' },
    { code: '2300', name: 'Payroll Liabilities',          typeCode: 'liability_payroll', parentCode: '2000' },
    { code: '2400', name: 'Accruals',                     typeCode: 'liability_accrued', parentCode: '2000' },
    { code: '2500', name: 'Deferred Revenue',             typeCode: 'liability_deferred', parentCode: '2000' },
    { code: '2700', name: 'Long-Term Borrowings',         typeCode: 'liability_loans',   parentCode: '2000' },
    { code: '2800', name: 'Income Tax Payable',           typeCode: 'liability_tax',     parentCode: '2000' },

    // 3xxx EQUITY
    { code: '3000', name: 'Equity',                       typeCode: 'equity_capital',    isGroup: true },
    { code: '3010', name: 'Issued Capital',               typeCode: 'equity_capital',    parentCode: '3000' },
    { code: '3100', name: 'Retained Earnings',            typeCode: 'equity_retained',   parentCode: '3000' },
    { code: '3200', name: 'Current Year Earnings',        typeCode: 'equity_current',    parentCode: '3000' },
    { code: '3400', name: 'Other Comprehensive Income',   typeCode: 'equity_other',      parentCode: '3000' },

    // 4xxx REVENUE
    { code: '4000', name: 'Revenue',                      typeCode: 'income_sales',      isGroup: true },
    { code: '4010', name: 'Sale of Goods',                typeCode: 'income_sales',      parentCode: '4000' },
    { code: '4020', name: 'Rendering of Services',        typeCode: 'income_service',    parentCode: '4000' },
    { code: '4030', name: 'Subscription Revenue',         typeCode: 'income_service',    parentCode: '4000' },
    { code: '4040', name: 'Shipping Recovery',            typeCode: 'income_other',      parentCode: '4000' },
    { code: '4090', name: 'Sales Discounts',              typeCode: 'income_sales',      parentCode: '4000' },
    { code: '4095', name: 'Sales Returns',                typeCode: 'income_sales',      parentCode: '4000' },

    // 5xxx COGS
    { code: '5000', name: 'Cost of Sales',                typeCode: 'expense_cogs',      isGroup: true },
    { code: '5100', name: 'Cost of Goods Sold',           typeCode: 'expense_cogs',      parentCode: '5000' },
    { code: '5110', name: 'Inbound Freight',              typeCode: 'expense_cogs',      parentCode: '5000' },
    { code: '5120', name: 'Customs Duty',                 typeCode: 'expense_cogs',      parentCode: '5000' },
    { code: '5190', name: 'Inventory Write-downs',        typeCode: 'expense_inv_loss',  parentCode: '5000' },
    { code: '5195', name: 'Purchase Price Variance',      typeCode: 'expense_cogs',      parentCode: '5000' },

    // 6xxx OPERATING EXPENSES
    { code: '6000', name: 'Operating Expenses',           typeCode: 'expense_other',     isGroup: true },
    { code: '6010', name: 'Salaries & Wages',             typeCode: 'expense_payroll',   parentCode: '6000' },
    { code: '6020', name: 'Employee Benefits',            typeCode: 'expense_payroll',   parentCode: '6000' },
    { code: '6100', name: 'Rent',                         typeCode: 'expense_rent',      parentCode: '6000' },
    { code: '6110', name: 'Utilities',                    typeCode: 'expense_utilities', parentCode: '6000' },
    { code: '6120', name: 'Telecom',                      typeCode: 'expense_utilities', parentCode: '6000' },
    { code: '6200', name: 'Marketing',                    typeCode: 'expense_marketing', parentCode: '6000' },
    { code: '6210', name: 'Travel',                       typeCode: 'expense_travel',    parentCode: '6000' },
    { code: '6300', name: 'Office Supplies',              typeCode: 'expense_other',     parentCode: '6000' },
    { code: '6310', name: 'Software',                     typeCode: 'expense_other',     parentCode: '6000' },
    { code: '6400', name: 'Professional Services',        typeCode: 'expense_prof',      parentCode: '6000' },
    { code: '6500', name: 'Insurance',                    typeCode: 'expense_other',     parentCode: '6000' },
    { code: '6600', name: 'Bank Charges',                 typeCode: 'expense_bank_fees', parentCode: '6000' },
    { code: '6700', name: 'Depreciation & Amortization',  typeCode: 'expense_depreciation', parentCode: '6000' },
    { code: '6900', name: 'Other Operating Expenses',     typeCode: 'expense_other',     parentCode: '6000' },

    // 7xxx OTHER I/E
    { code: '7000', name: 'Other Income / Expense',       typeCode: 'income_other',      isGroup: true },
    { code: '7010', name: 'Interest Income',              typeCode: 'income_interest',   parentCode: '7000' },
    { code: '7100', name: 'Finance Costs',                typeCode: 'expense_interest',  parentCode: '7000' },
    { code: '7200', name: 'FX Gains',                     typeCode: 'income_fx_gain',    parentCode: '7000' },
    { code: '7210', name: 'FX Losses',                    typeCode: 'expense_fx_loss',   parentCode: '7000' },
    { code: '7900', name: 'Impairment Losses',            typeCode: 'expense_other',     parentCode: '7000' },

    // 8xxx INCOME TAX
    { code: '8000', name: 'Income Tax Expense',           typeCode: 'expense_tax',       parentCode: '7000' },

    // 9xxx ROUNDING
    { code: '9100', name: 'Rounding Gain',                typeCode: 'income_other',      parentCode: '7000' },
    { code: '9110', name: 'Rounding Loss',                typeCode: 'expense_other',     parentCode: '6000' },
  ],

  purposes: {
    ar: '1200', ar_advances: '2160', ar_writeoff: '7900', ap: '2100', ap_advances: '1500', gr_ir: '2150',
    cash: '1010', bank: '1020', suspense: '1099',
    inventory: '1300', inventory_in_transit: '1310', inventory_loss: '5190',
    cogs: '5100', cogs_freight: '5110', cogs_duty: '5120', purchase_pricediff: '5195',
    sales_revenue: '4010', service_revenue: '4020', subscription_revenue: '4030',
    other_revenue: '4040', shipping_revenue: '4040', sales_discount: '4090', sales_returns: '4095',
    output_tax: '2200', input_tax: '1450', tax_payable: '2800', tax_expense: '8000',
    fx_gain: '7200', fx_loss: '7210',
    payroll_wages: '6010', payroll_benefits: '6020', payroll_payable: '2300',
    fixed_assets: '1600', accum_depreciation: '1625', depreciation_expense: '6700', intangibles: '1700',
    expense_rent: '6100', expense_utilities: '6110', expense_marketing: '6200',
    expense_travel: '6210', expense_professional: '6400', expense_other: '6900',
    income_interest: '7010', expense_interest: '7100',
    equity_capital: '3010', equity_retained: '3100',
    rounding_gain: '9100', rounding_loss: '9110',
  },

  journals: [
    { code: 'SAL', name: 'Sales',     type: 'sale',     sequencePrefix: 'SAL/', defaultCreditPurpose: 'sales_revenue', defaultDebitPurpose: 'ar' },
    { code: 'PUR', name: 'Purchase',  type: 'purchase', sequencePrefix: 'PUR/', defaultDebitPurpose: 'inventory', defaultCreditPurpose: 'ap' },
    { code: 'BNK', name: 'Bank',      type: 'bank',     sequencePrefix: 'BNK/' },
    { code: 'CSH', name: 'Cash',      type: 'cash',     sequencePrefix: 'CSH/' },
    { code: 'STK', name: 'Stock',     type: 'stock',    sequencePrefix: 'STK/', defaultDebitPurpose: 'cogs', defaultCreditPurpose: 'inventory' },
    { code: 'GEN', name: 'General',   type: 'general',  sequencePrefix: 'GEN/' },
    { code: 'OPN', name: 'Opening',   type: 'opening',  sequencePrefix: 'OPN/' },
    { code: 'TAX', name: 'Tax',       type: 'tax',      sequencePrefix: 'TAX/' },
  ],

  taxes: [],

  fiscalYear: { startMonth: 1, periodLength: 'monthly' },
}
