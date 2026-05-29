/**
 * Canonical Account Purpose CATALOG — the universal list of symbolic
 * names that posting rules reference. These are seed METADATA rows that
 * declare a purpose exists; the actual binding (purpose → account uuid)
 * happens per-company during ChartInstaller.install().
 *
 * NOTE: this file seeds the purpose definitions WITHOUT the accountId
 * binding. ChartInstaller later writes the per-company bindings into
 * separate AccountPurpose rows with `accountId` populated.
 *
 * Naming convention:
 *   - lowercase snake_case
 *   - prefix by domain when not universal (e.g. `payroll_wages`)
 *   - keep stable across versions (rules depend on these strings)
 *
 * Adding a new purpose:
 *   1. Add a row here
 *   2. Add a binding for every chart template that should support it
 *   3. Use the code in any new posting rule
 */
export default {
  model: 'acc_account_purposes',
  noupdate: true,
  records: [
    // ─── Receivables / Payables ──────────────────────────────────────────
    { xmlid: 'acc.purpose_ar',            code: 'ar',            name: 'Accounts Receivable',           description: 'Customer balances owed to us', priority: 100 },
    { xmlid: 'acc.purpose_ar_advances',   code: 'ar_advances',   name: 'Customer Advances Received',    description: 'Prepayments from customers (liability until invoiced)', priority: 100 },
    { xmlid: 'acc.purpose_ar_deposits',   code: 'ar_deposits',   name: 'Customer Security Deposits',    description: 'Refundable deposits held', priority: 100 },
    { xmlid: 'acc.purpose_ar_writeoff',   code: 'ar_writeoff',   name: 'Bad Debt Expense',              description: 'A/R write-offs', priority: 100 },
    { xmlid: 'acc.purpose_ap',            code: 'ap',            name: 'Accounts Payable',              description: 'Vendor balances we owe', priority: 100 },
    { xmlid: 'acc.purpose_ap_advances',   code: 'ap_advances',   name: 'Vendor Advances Paid',          description: 'Prepayments to vendors (asset until billed)', priority: 100 },
    { xmlid: 'acc.purpose_gr_ir',         code: 'gr_ir',         name: 'GR/IR Clearing',                description: 'Goods Received / Invoice Not Received', priority: 100 },

    // ─── Cash & Bank ─────────────────────────────────────────────────────
    { xmlid: 'acc.purpose_cash',          code: 'cash',          name: 'Petty Cash',                    description: 'Physical cash on hand', priority: 100 },
    { xmlid: 'acc.purpose_bank',          code: 'bank',          name: 'Operating Bank Account',        description: 'Main checking/operating bank', priority: 100 },
    { xmlid: 'acc.purpose_bank_savings',  code: 'bank_savings',  name: 'Savings / Money Market',        description: '', priority: 100 },
    { xmlid: 'acc.purpose_bank_payroll',  code: 'bank_payroll',  name: 'Payroll Bank Account',          description: '', priority: 100 },
    { xmlid: 'acc.purpose_bank_clearing', code: 'bank_clearing', name: 'Bank Clearing / In-Transit',    description: 'Payments en route between banks', priority: 100 },
    { xmlid: 'acc.purpose_suspense',      code: 'suspense',      name: 'Suspense / Unallocated',        description: 'Holding account for unmatched receipts', priority: 100 },

    // ─── Inventory & COGS ────────────────────────────────────────────────
    { xmlid: 'acc.purpose_inventory',         code: 'inventory',         name: 'Inventory Asset',         description: 'On-hand stock valuation', priority: 100 },
    { xmlid: 'acc.purpose_inventory_in_transit', code: 'inventory_in_transit', name: 'Inventory In Transit', description: 'Stock moving between locations', priority: 100 },
    { xmlid: 'acc.purpose_inventory_loss',    code: 'inventory_loss',    name: 'Inventory Loss / Shrinkage', description: 'Adjustments, scrap, damage', priority: 100 },
    { xmlid: 'acc.purpose_cogs',              code: 'cogs',              name: 'Cost of Goods Sold',      description: 'COGS expense at delivery', priority: 100 },
    { xmlid: 'acc.purpose_cogs_freight',      code: 'cogs_freight',      name: 'Inbound Freight (COGS)',  description: 'Landed-cost freight component', priority: 100 },
    { xmlid: 'acc.purpose_cogs_duty',         code: 'cogs_duty',         name: 'Inbound Duty (COGS)',     description: 'Landed-cost duty component', priority: 100 },
    { xmlid: 'acc.purpose_purchase_pricediff', code: 'purchase_pricediff', name: 'Purchase Price Variance', description: 'Std cost vs invoice price delta', priority: 100 },

    // ─── Revenue ─────────────────────────────────────────────────────────
    { xmlid: 'acc.purpose_sales_revenue',  code: 'sales_revenue',  name: 'Sales Revenue',                description: 'Goods revenue at confirmation', priority: 100 },
    { xmlid: 'acc.purpose_service_revenue', code: 'service_revenue', name: 'Service Revenue',           description: 'Service income', priority: 100 },
    { xmlid: 'acc.purpose_subscription_revenue', code: 'subscription_revenue', name: 'Subscription Revenue', description: 'Recurring revenue', priority: 100 },
    { xmlid: 'acc.purpose_other_revenue',  code: 'other_revenue',  name: 'Other Revenue',                description: 'Misc operating income', priority: 100 },
    { xmlid: 'acc.purpose_shipping_revenue', code: 'shipping_revenue', name: 'Shipping Revenue',         description: 'Charged-back shipping', priority: 100 },
    { xmlid: 'acc.purpose_sales_discount', code: 'sales_discount', name: 'Sales Discounts',              description: 'Contra-revenue for discounts given', priority: 100 },
    { xmlid: 'acc.purpose_sales_returns',  code: 'sales_returns',  name: 'Sales Returns & Allowances',   description: 'Contra-revenue for returns', priority: 100 },

    // ─── Taxes ───────────────────────────────────────────────────────────
    { xmlid: 'acc.purpose_output_tax',     code: 'output_tax',     name: 'Output Tax Payable (VAT/GST)', description: 'Sales tax collected', priority: 100 },
    { xmlid: 'acc.purpose_input_tax',      code: 'input_tax',      name: 'Input Tax Receivable (VAT)',   description: 'Purchase tax recoverable', priority: 100 },
    { xmlid: 'acc.purpose_tax_withholding', code: 'tax_withholding', name: 'Withholding Tax Payable',    description: 'Tax withheld from vendor/employee', priority: 100 },
    { xmlid: 'acc.purpose_tax_payable',    code: 'tax_payable',    name: 'Income Tax Payable',           description: '', priority: 100 },
    { xmlid: 'acc.purpose_tax_expense',    code: 'tax_expense',    name: 'Income Tax Expense',           description: '', priority: 100 },

    // ─── FX ──────────────────────────────────────────────────────────────
    { xmlid: 'acc.purpose_fx_gain',        code: 'fx_gain',        name: 'Realised FX Gain',             description: '', priority: 100 },
    { xmlid: 'acc.purpose_fx_loss',        code: 'fx_loss',        name: 'Realised FX Loss',             description: '', priority: 100 },
    { xmlid: 'acc.purpose_fx_unrealised_gain', code: 'fx_unrealised_gain', name: 'Unrealised FX Gain', description: 'Revaluation gain on open items', priority: 100 },
    { xmlid: 'acc.purpose_fx_unrealised_loss', code: 'fx_unrealised_loss', name: 'Unrealised FX Loss', description: 'Revaluation loss on open items', priority: 100 },

    // ─── Payroll ─────────────────────────────────────────────────────────
    { xmlid: 'acc.purpose_payroll_wages',     code: 'payroll_wages',     name: 'Wages & Salaries',         description: '', priority: 100 },
    { xmlid: 'acc.purpose_payroll_benefits',  code: 'payroll_benefits',  name: 'Employee Benefits',         description: '', priority: 100 },
    { xmlid: 'acc.purpose_payroll_tax_employer', code: 'payroll_tax_employer', name: 'Employer Payroll Tax', description: '', priority: 100 },
    { xmlid: 'acc.purpose_payroll_payable',   code: 'payroll_payable',   name: 'Payroll Payable',           description: 'Net wages owed to employees', priority: 100 },
    { xmlid: 'acc.purpose_payroll_tax_payable', code: 'payroll_tax_payable', name: 'Payroll Tax Payable', description: 'Withheld tax owed to authority', priority: 100 },

    // ─── Assets / Depreciation ───────────────────────────────────────────
    { xmlid: 'acc.purpose_fixed_assets',   code: 'fixed_assets',   name: 'Fixed Assets (Gross)',          description: '', priority: 100 },
    { xmlid: 'acc.purpose_accum_depreciation', code: 'accum_depreciation', name: 'Accumulated Depreciation', description: '', priority: 100 },
    { xmlid: 'acc.purpose_depreciation_expense', code: 'depreciation_expense', name: 'Depreciation Expense', description: '', priority: 100 },
    { xmlid: 'acc.purpose_intangibles',    code: 'intangibles',    name: 'Intangible Assets',             description: '', priority: 100 },

    // ─── Operating Expenses ──────────────────────────────────────────────
    { xmlid: 'acc.purpose_expense_rent',       code: 'expense_rent',       name: 'Rent Expense',          description: '', priority: 100 },
    { xmlid: 'acc.purpose_expense_utilities',  code: 'expense_utilities',  name: 'Utilities Expense',     description: '', priority: 100 },
    { xmlid: 'acc.purpose_expense_telecom',    code: 'expense_telecom',    name: 'Telecom Expense',       description: '', priority: 100 },
    { xmlid: 'acc.purpose_expense_marketing',  code: 'expense_marketing',  name: 'Marketing Expense',     description: '', priority: 100 },
    { xmlid: 'acc.purpose_expense_travel',     code: 'expense_travel',     name: 'Travel Expense',        description: '', priority: 100 },
    { xmlid: 'acc.purpose_expense_meals',      code: 'expense_meals',      name: 'Meals & Entertainment', description: '', priority: 100 },
    { xmlid: 'acc.purpose_expense_office',     code: 'expense_office',     name: 'Office Supplies',       description: '', priority: 100 },
    { xmlid: 'acc.purpose_expense_software',   code: 'expense_software',   name: 'Software Subscriptions', description: '', priority: 100 },
    { xmlid: 'acc.purpose_expense_professional', code: 'expense_professional', name: 'Professional Services', description: 'Legal, accounting, consulting', priority: 100 },
    { xmlid: 'acc.purpose_expense_insurance',  code: 'expense_insurance',  name: 'Insurance Expense',     description: '', priority: 100 },
    { xmlid: 'acc.purpose_expense_repairs',    code: 'expense_repairs',    name: 'Repairs & Maintenance', description: '', priority: 100 },
    { xmlid: 'acc.purpose_expense_bank_fees',  code: 'expense_bank_fees',  name: 'Bank Fees & Charges',   description: '', priority: 100 },
    { xmlid: 'acc.purpose_expense_interest',   code: 'expense_interest',   name: 'Interest Expense',      description: '', priority: 100 },
    { xmlid: 'acc.purpose_expense_other',      code: 'expense_other',      name: 'Other Operating Expense', description: '', priority: 100 },

    // ─── Other Income ────────────────────────────────────────────────────
    { xmlid: 'acc.purpose_income_interest',  code: 'income_interest',  name: 'Interest Income',           description: '', priority: 100 },
    { xmlid: 'acc.purpose_income_rebates',   code: 'income_rebates',   name: 'Vendor Rebates',            description: '', priority: 100 },

    // ─── Equity ──────────────────────────────────────────────────────────
    { xmlid: 'acc.purpose_equity_capital',   code: 'equity_capital',   name: 'Share Capital',             description: '', priority: 100 },
    { xmlid: 'acc.purpose_equity_retained',  code: 'equity_retained',  name: 'Retained Earnings',         description: '', priority: 100 },
    { xmlid: 'acc.purpose_equity_dividends', code: 'equity_dividends', name: 'Dividends / Distributions', description: '', priority: 100 },

    // ─── Rounding / Differences ──────────────────────────────────────────
    { xmlid: 'acc.purpose_rounding_gain',    code: 'rounding_gain',    name: 'Rounding Gain',             description: '', priority: 100 },
    { xmlid: 'acc.purpose_rounding_loss',    code: 'rounding_loss',    name: 'Rounding Loss',             description: '', priority: 100 },
    { xmlid: 'acc.purpose_cash_discount_taken', code: 'cash_discount_taken', name: 'Cash Discount Taken (income)', description: 'Early-pay discount captured', priority: 100 },
    { xmlid: 'acc.purpose_cash_discount_given', code: 'cash_discount_given', name: 'Cash Discount Given (expense)', description: 'Early-pay discount offered', priority: 100 },
  ],
}
