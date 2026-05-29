/**
 * Universal Account Types — classification layer that every chart of
 * accounts maps to. These rows are TENANT-INDEPENDENT (multiTenant=false
 * on the model) and seeded once per installation. They drive:
 *
 *   - Statement composition (Balance Sheet / P&L / Cash Flow)
 *   - Normal balance side (debit-natured vs credit-natured)
 *   - Account behavior (reconcilable, depreciation, etc.)
 *
 * Charts of accounts (US GAAP, IFRS, KSA SOCPA, UAE, etc.) reference
 * these types via `accountTypeId`. So a single "Cash" account in any
 * country maps to type `asset_cash` and the engine knows it's a debit-
 * natured current asset that appears on the BS and CF.
 */
export default {
  model: 'acc_account_types',
  noupdate: true,
  records: [
    // ─── ASSETS (debit-natured) ──────────────────────────────────────────
    { xmlid: 'acc.type_asset_cash',        code: 'asset_cash',        name: 'Cash & Cash Equivalents',     nature: 'debit',  category: 'asset_current',     inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: true,  sequence: 10 },
    { xmlid: 'acc.type_asset_bank',        code: 'asset_bank',        name: 'Bank Accounts',               nature: 'debit',  category: 'asset_current',     inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: true,  sequence: 11 },
    { xmlid: 'acc.type_asset_receivable',  code: 'asset_receivable',  name: 'Accounts Receivable',         nature: 'debit',  category: 'asset_receivable',  inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 20 },
    { xmlid: 'acc.type_asset_inventory',   code: 'asset_inventory',   name: 'Inventory',                   nature: 'debit',  category: 'asset_inventory',   inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 30 },
    { xmlid: 'acc.type_asset_prepayment',  code: 'asset_prepayment',  name: 'Prepayments',                 nature: 'debit',  category: 'asset_prepayment',  inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 40 },
    { xmlid: 'acc.type_asset_tax_recvbl', code: 'asset_tax_recvbl', name: 'Tax Receivable (Input VAT)',  nature: 'debit',  category: 'asset_current',     inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 45 },
    { xmlid: 'acc.type_asset_current',     code: 'asset_current',     name: 'Other Current Assets',        nature: 'debit',  category: 'asset_current',     inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 50 },
    { xmlid: 'acc.type_asset_fixed',       code: 'asset_fixed',       name: 'Fixed Assets (Gross)',        nature: 'debit',  category: 'asset_fixed',       inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 60 },
    { xmlid: 'acc.type_asset_depreciation', code: 'asset_depreciation', name: 'Accumulated Depreciation', nature: 'credit', category: 'asset_fixed',       inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 61 },
    { xmlid: 'acc.type_asset_intangible',  code: 'asset_intangible',  name: 'Intangible Assets',           nature: 'debit',  category: 'asset_fixed',       inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 65 },
    { xmlid: 'acc.type_asset_other',       code: 'asset_other',       name: 'Other Non-Current Assets',    nature: 'debit',  category: 'asset_other',       inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 70 },

    // ─── LIABILITIES (credit-natured) ────────────────────────────────────
    { xmlid: 'acc.type_liability_payable', code: 'liability_payable', name: 'Accounts Payable',            nature: 'credit', category: 'liability_payable', inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 100 },
    { xmlid: 'acc.type_liability_gr_ir',   code: 'liability_gr_ir',   name: 'Goods Received / Invoice Not Received', nature: 'credit', category: 'liability_payable', inBalanceSheet: true, inIncomeStatement: false, inCashFlow: false, sequence: 101 },
    { xmlid: 'acc.type_liability_tax',     code: 'liability_tax',     name: 'Tax Payable (Output VAT)',    nature: 'credit', category: 'liability_tax',     inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 110 },
    { xmlid: 'acc.type_liability_payroll', code: 'liability_payroll', name: 'Payroll Liabilities',         nature: 'credit', category: 'liability_current', inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 115 },
    { xmlid: 'acc.type_liability_accrued', code: 'liability_accrued', name: 'Accrued Liabilities',         nature: 'credit', category: 'liability_current', inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 120 },
    { xmlid: 'acc.type_liability_deferred', code: 'liability_deferred', name: 'Deferred Revenue',          nature: 'credit', category: 'liability_current', inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 125 },
    { xmlid: 'acc.type_liability_current', code: 'liability_current', name: 'Other Current Liabilities',   nature: 'credit', category: 'liability_current', inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 130 },
    { xmlid: 'acc.type_liability_loans',   code: 'liability_loans',   name: 'Loans & Long-Term Debt',      nature: 'credit', category: 'liability_long_term', inBalanceSheet: true, inIncomeStatement: false, inCashFlow: true,  sequence: 150 },
    { xmlid: 'acc.type_liability_long_term', code: 'liability_long_term', name: 'Other Non-Current Liabilities', nature: 'credit', category: 'liability_long_term', inBalanceSheet: true, inIncomeStatement: false, inCashFlow: false, sequence: 160 },

    // ─── EQUITY (credit-natured) ─────────────────────────────────────────
    { xmlid: 'acc.type_equity_capital',    code: 'equity_capital',    name: 'Share Capital',               nature: 'credit', category: 'equity',            inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: true,  sequence: 200 },
    { xmlid: 'acc.type_equity_retained',   code: 'equity_retained',   name: 'Retained Earnings',           nature: 'credit', category: 'equity',            inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 210 },
    { xmlid: 'acc.type_equity_current',    code: 'equity_current',    name: 'Current Year Earnings',       nature: 'credit', category: 'equity',            inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 220 },
    { xmlid: 'acc.type_equity_other',      code: 'equity_other',      name: 'Other Equity (OCI, Reserves)', nature: 'credit', category: 'equity',           inBalanceSheet: true,  inIncomeStatement: false, inCashFlow: false, sequence: 230 },

    // ─── INCOME (credit-natured) ─────────────────────────────────────────
    { xmlid: 'acc.type_income_sales',      code: 'income_sales',      name: 'Sales Revenue',               nature: 'credit', category: 'income',            inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 300 },
    { xmlid: 'acc.type_income_service',    code: 'income_service',    name: 'Service Revenue',             nature: 'credit', category: 'income',            inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 310 },
    { xmlid: 'acc.type_income_other',      code: 'income_other',      name: 'Other Income',                nature: 'credit', category: 'income_other',      inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 320 },
    { xmlid: 'acc.type_income_fx_gain',    code: 'income_fx_gain',    name: 'FX Gains',                    nature: 'credit', category: 'income_other',      inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 330 },
    { xmlid: 'acc.type_income_interest',   code: 'income_interest',   name: 'Interest Income',             nature: 'credit', category: 'income_other',      inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 340 },

    // ─── EXPENSES (debit-natured) ────────────────────────────────────────
    { xmlid: 'acc.type_expense_cogs',      code: 'expense_cogs',      name: 'Cost of Goods Sold',          nature: 'debit',  category: 'expense_cogs',      inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 400 },
    { xmlid: 'acc.type_expense_inv_loss',  code: 'expense_inv_loss',  name: 'Inventory Loss / Write-off',  nature: 'debit',  category: 'expense_cogs',      inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 405 },
    { xmlid: 'acc.type_expense_payroll',   code: 'expense_payroll',   name: 'Payroll & Benefits',          nature: 'debit',  category: 'expense',           inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 410 },
    { xmlid: 'acc.type_expense_rent',      code: 'expense_rent',      name: 'Rent & Occupancy',            nature: 'debit',  category: 'expense',           inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 420 },
    { xmlid: 'acc.type_expense_marketing', code: 'expense_marketing', name: 'Marketing & Advertising',     nature: 'debit',  category: 'expense',           inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 430 },
    { xmlid: 'acc.type_expense_utilities', code: 'expense_utilities', name: 'Utilities & Telecom',         nature: 'debit',  category: 'expense',           inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 440 },
    { xmlid: 'acc.type_expense_travel',    code: 'expense_travel',    name: 'Travel & Entertainment',      nature: 'debit',  category: 'expense',           inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 450 },
    { xmlid: 'acc.type_expense_prof',      code: 'expense_prof',      name: 'Professional Services',       nature: 'debit',  category: 'expense',           inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 460 },
    { xmlid: 'acc.type_expense_bank_fees', code: 'expense_bank_fees', name: 'Bank Fees & Charges',         nature: 'debit',  category: 'expense',           inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 465 },
    { xmlid: 'acc.type_expense_fx_loss',   code: 'expense_fx_loss',   name: 'FX Losses',                   nature: 'debit',  category: 'expense_other',     inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 470 },
    { xmlid: 'acc.type_expense_depreciation', code: 'expense_depreciation', name: 'Depreciation & Amortization', nature: 'debit', category: 'expense_depreciation', inBalanceSheet: false, inIncomeStatement: true, inCashFlow: false, sequence: 480 },
    { xmlid: 'acc.type_expense_interest',  code: 'expense_interest',  name: 'Interest Expense',            nature: 'debit',  category: 'expense',           inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 490 },
    { xmlid: 'acc.type_expense_tax',       code: 'expense_tax',       name: 'Income Tax Expense',          nature: 'debit',  category: 'expense_tax',       inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 495 },
    { xmlid: 'acc.type_expense_other',     code: 'expense_other',     name: 'Other Operating Expenses',    nature: 'debit',  category: 'expense_other',     inBalanceSheet: false, inIncomeStatement: true,  inCashFlow: false, sequence: 499 },

    // ─── OFF-BALANCE ─────────────────────────────────────────────────────
    { xmlid: 'acc.type_off_balance',       code: 'off_balance',       name: 'Off-Balance Sheet',           nature: 'debit',  category: 'off_balance',       inBalanceSheet: false, inIncomeStatement: false, inCashFlow: false, sequence: 900 },
  ],
}
