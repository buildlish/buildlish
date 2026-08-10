/**
 * Example annual budget skeleton. noupdate=true so admin edits stick.
 * Tenants generally create their own; this gets new installs a useful
 * starting shape.
 */
export default {
  model: 'acc_budgets',
  noupdate: true,
  records: [
    {
      xmlid: 'bud.fy_annual_baseline',
      code: 'fy_annual_baseline', name: 'FY Annual Baseline',
      description: 'Top-down annual baseline budget — replace with your numbers.',
      budgetStyle: 'annual', direction: 'top_down',
      currencyCode: 'USD',
      totalPlannedAmount: 0, totalActualAmount: 0,
      warnAtPct: 85.0, blockAtPct: 100.0, enforceCommitments: false,
      state: 'draft',
    },
    {
      xmlid: 'bud.fy_rolling_12m',
      code: 'fy_rolling_12m', name: 'Rolling 12-month forecast',
      description: 'Re-forecast monthly, always 12 months ahead.',
      budgetStyle: 'rolling_12m', direction: 'bottom_up',
      currencyCode: 'USD',
      warnAtPct: 90.0, blockAtPct: 105.0, enforceCommitments: false,
      state: 'draft',
    },
  ],
}
