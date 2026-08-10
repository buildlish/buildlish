/**
 * Standard provision templates — common accruals every accountant
 * needs out-of-the-box. Account references are by purpose so they
 * resolve per-tenant via AccountPurpose.
 */
export default {
  model: 'acc_provision_templates',
  noupdate: false,
  records: [
    {
      xmlid: 'prv.tmpl_vacation', code: 'vacation_accrual',
      name: 'Vacation / annual leave accrual',
      description: 'Monthly accrual of vacation liability at 8.33% (24 days/yr) of base salary.',
      provisionKind: 'vacation', standardsBasis: 'ias_37',
      calculationKind: 'percent_of_base', basePercent: 8.3333,
      cadence: 'monthly', reversalKind: 'consumed_on_event',
      consumptionEvent: 'hr.leave:taken',
      isActive: true,
    },
    {
      xmlid: 'prv.tmpl_bonus', code: 'annual_bonus_accrual',
      name: 'Annual performance bonus accrual',
      description: 'Monthly straight-line accrual of expected annual bonus pool.',
      provisionKind: 'bonus', standardsBasis: 'ias_37',
      calculationKind: 'fixed_amount', fixedAmount: 0,
      cadence: 'monthly', reversalKind: 'auto_reverse_next_period',
      isActive: true,
    },
    {
      xmlid: 'prv.tmpl_warranty', code: 'warranty_provision',
      name: 'Product warranty provision',
      description: 'Accrue 1.5% of sales revenue each month for warranty claims.',
      provisionKind: 'warranty', standardsBasis: 'ias_37',
      calculationKind: 'percent_of_base', basePercent: 1.5,
      baseAccountFilter: { accountTypeCodes: ['income_sales'] },
      cadence: 'monthly', reversalKind: 'consumed_on_event',
      consumptionEvent: 'warranty:claim_paid',
      isActive: true,
    },
    {
      xmlid: 'prv.tmpl_bad_debt', code: 'expected_credit_loss',
      name: 'Expected credit loss (IFRS 9)',
      description: 'Quarterly ECL provision against AR aging buckets.',
      provisionKind: 'bad_debt', standardsBasis: 'ifrs_9_ecl',
      calculationKind: 'formula',
      formula: { expr: '(ar_0_30 * 0.005) + (ar_31_60 * 0.02) + (ar_61_90 * 0.10) + (ar_91_plus * 0.50)' },
      cadence: 'quarterly', reversalKind: 'consumed_on_event',
      consumptionEvent: 'ar:written_off',
      isActive: true,
    },
    {
      xmlid: 'prv.tmpl_legal', code: 'legal_disputes',
      name: 'Legal disputes provision',
      description: 'One-off provisions per active legal case based on best estimate.',
      provisionKind: 'legal_dispute', standardsBasis: 'ias_37',
      calculationKind: 'best_estimate',
      cadence: 'on_event', triggerEvent: 'legal:case_recognised',
      reversalKind: 'released_on_condition',
      requiresApproval: true,
      isActive: true,
    },
    {
      xmlid: 'prv.tmpl_decommissioning', code: 'decommissioning',
      name: 'Asset decommissioning / restoration',
      description: 'Discounted present-value provision booked on asset acquisition.',
      provisionKind: 'decommissioning', standardsBasis: 'ias_37',
      calculationKind: 'discounted_present_value', discountRatePct: 5.0,
      cadence: 'on_event', triggerEvent: 'asset:capitalised',
      reversalKind: 'consumed_on_event', consumptionEvent: 'asset:retired',
      isActive: true,
    },
  ],
}
