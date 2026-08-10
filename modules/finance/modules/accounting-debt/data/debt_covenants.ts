/**
 * Standard debt-covenant catalog — common ratios that most senior
 * facilities require. Linked to specific DebtInstrument by the tenant
 * post-install.
 */
export default {
  model: 'acc_debt_covenants',
  noupdate: false,
  records: [
    {
      xmlid: 'debt.cov_leverage_3_5x',
      code: 'leverage_max_3_5x', name: 'Net Debt / EBITDA ≤ 3.5x',
      covenantKind: 'leverage_ratio',
      formula: {
        numerator:   { kind: 'aggregate', source: 'ledger', accountTypeCodes: ['liability_debt_*'], op: 'sum' },
        denominator: { kind: 'rolling_12m', source: 'statistical', accountCode: 'ebitda', op: 'sum' },
        resultUnit: 'ratio_x',
      },
      expectedUnit: 'ratio', operator: '<=', thresholdValue: 3.5,
      headroomWarningPct: 10.0, testCadence: 'quarterly', cureRightDays: 30,
      isActive: true, currentStatus: 'not_tested',
    },
    {
      xmlid: 'debt.cov_interest_cover_4x',
      code: 'interest_coverage_min_4x', name: 'Interest Coverage ≥ 4.0x',
      covenantKind: 'interest_coverage',
      formula: {
        numerator:   { kind: 'rolling_12m', source: 'statistical', accountCode: 'ebitda', op: 'sum' },
        denominator: { kind: 'aggregate', source: 'ledger', accountTypeCodes: ['expense_interest'], op: 'sum' },
        resultUnit: 'ratio_x',
      },
      expectedUnit: 'ratio', operator: '>=', thresholdValue: 4.0,
      headroomWarningPct: 10.0, testCadence: 'quarterly', cureRightDays: 30,
      isActive: true, currentStatus: 'not_tested',
    },
    {
      xmlid: 'debt.cov_min_liquidity_10m',
      code: 'min_liquidity_10m', name: 'Min Liquidity ≥ 10m',
      covenantKind: 'min_liquidity',
      formula: { numerator: { kind: 'aggregate', source: 'ledger', accountTypeCodes: ['asset_cash','asset_bank'], op: 'sum' } },
      expectedUnit: 'USD_millions', operator: '>=', thresholdValue: 10000000,
      headroomWarningPct: 20.0, testCadence: 'monthly', cureRightDays: 5,
      isActive: true, currentStatus: 'not_tested',
    },
    {
      xmlid: 'debt.cov_min_ebitda',
      code: 'min_quarterly_ebitda', name: 'Min Quarterly EBITDA ≥ 2m',
      covenantKind: 'min_ebitda',
      formula: { numerator: { kind: 'rolling_quarter', source: 'statistical', accountCode: 'ebitda', op: 'sum' } },
      expectedUnit: 'USD', operator: '>=', thresholdValue: 2000000,
      testCadence: 'quarterly', cureRightDays: 30,
      isActive: true, currentStatus: 'not_tested',
    },
    {
      xmlid: 'debt.cov_max_capex',
      code: 'max_annual_capex', name: 'Max Annual CapEx ≤ 5m',
      covenantKind: 'max_capex',
      formula: { numerator: { kind: 'rolling_12m', source: 'ledger', accountTypeCodes: ['asset_fixed_*'], op: 'sum_additions' } },
      expectedUnit: 'USD', operator: '<=', thresholdValue: 5000000,
      testCadence: 'quarterly', isActive: true, currentStatus: 'not_tested',
    },
    {
      xmlid: 'debt.cov_dscr',
      code: 'dscr_min_1_25x', name: 'DSCR ≥ 1.25x',
      covenantKind: 'fixed_charge_coverage',
      formula: {
        numerator:   { kind: 'rolling_12m', source: 'statistical', accountCode: 'cfo_pre_debt_service', op: 'sum' },
        denominator: { kind: 'rolling_12m', source: 'ledger', accountTypeCodes: ['expense_interest','asset_cash_debt_principal'], op: 'sum' },
        resultUnit: 'ratio_x',
      },
      expectedUnit: 'ratio', operator: '>=', thresholdValue: 1.25,
      testCadence: 'quarterly', isActive: true, currentStatus: 'not_tested',
    },
  ],
}
