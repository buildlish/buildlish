/**
 * Standard month-end close checklist. Every CloseRun starts with a
 * copy of these tasks; tenants prune or extend.
 */
export default {
  model: 'acc_close_task_templates',
  noupdate: false,
  records: [
    // Reconciliation
    { xmlid: 'close.tmpl_bank_recon',    code: 'bank_reconciliation',     name: 'Reconcile bank accounts',       category: 'reconciliation', sequence: 10,  frequency: 'monthly', dueOffsetDays: 3,  isBlocking: true, automationKind: 'auto_check', automationHandler: 'check.bank_reconciliation_complete' },
    { xmlid: 'close.tmpl_ar_match',      code: 'ar_matching',             name: 'Match open AR to receipts',     category: 'reconciliation', sequence: 12,  frequency: 'monthly', dueOffsetDays: 3,  isBlocking: false },
    { xmlid: 'close.tmpl_ap_match',      code: 'ap_matching',             name: 'Three-way match open bills',    category: 'reconciliation', sequence: 14,  frequency: 'monthly', dueOffsetDays: 3,  isBlocking: false },
    { xmlid: 'close.tmpl_inter_co',      code: 'intercompany_match',      name: 'Reconcile intercompany',        category: 'reconciliation', sequence: 16,  frequency: 'monthly', dueOffsetDays: 5,  isBlocking: true },
    { xmlid: 'close.tmpl_suspense',      code: 'suspense_clear',          name: 'Clear suspense accounts',       category: 'reconciliation', sequence: 18,  frequency: 'monthly', dueOffsetDays: 5,  isBlocking: true },

    // Accruals & depreciation
    { xmlid: 'close.tmpl_payroll',       code: 'payroll_accrual',         name: 'Post payroll accrual',          category: 'accruals',       sequence: 20,  frequency: 'monthly', dueOffsetDays: 2,  isBlocking: true,  automationKind: 'auto_run', automationHandler: 'run.payroll_accrual' },
    { xmlid: 'close.tmpl_vacation_acc',  code: 'vacation_accrual',        name: 'Run vacation accrual',          category: 'accruals',       sequence: 22,  frequency: 'monthly', dueOffsetDays: 2,  isBlocking: false, automationKind: 'auto_run', automationHandler: 'run.vacation_accrual' },
    { xmlid: 'close.tmpl_bonus_acc',     code: 'bonus_accrual',           name: 'Update bonus pool accrual',     category: 'accruals',       sequence: 24,  frequency: 'monthly', dueOffsetDays: 2,  isBlocking: false },
    { xmlid: 'close.tmpl_depr',          code: 'depreciation_run',        name: 'Post depreciation steps',       category: 'depreciation',   sequence: 30,  frequency: 'monthly', dueOffsetDays: 1,  isBlocking: true,  automationKind: 'auto_run', automationHandler: 'run.depreciation_steps' },
    { xmlid: 'close.tmpl_lease',         code: 'lease_schedules',         name: 'Post lease schedules',          category: 'depreciation',   sequence: 32,  frequency: 'monthly', dueOffsetDays: 1,  isBlocking: true,  automationKind: 'auto_run', automationHandler: 'run.lease_schedules' },

    // FX & revaluation
    { xmlid: 'close.tmpl_fx_rates',      code: 'fx_rates_load',           name: 'Load period-end FX rates',      category: 'fx_revaluation', sequence: 40,  frequency: 'monthly', dueOffsetDays: 1,  isBlocking: true },
    { xmlid: 'close.tmpl_fx_reval',      code: 'fx_revaluation',          name: 'Run FX revaluation',            category: 'fx_revaluation', sequence: 42,  frequency: 'monthly', dueOffsetDays: 2,  isBlocking: true,  automationKind: 'auto_run', automationHandler: 'run.fx_revaluation' },

    // Tax
    { xmlid: 'close.tmpl_vat_compute',   code: 'vat_compute',             name: 'Compute VAT return draft',      category: 'tax',            sequence: 50,  frequency: 'monthly', dueOffsetDays: 5,  isBlocking: false, automationKind: 'auto_run', automationHandler: 'run.tax_return_compute' },
    { xmlid: 'close.tmpl_wht',           code: 'withholding_remit',       name: 'Remit withholding tax',         category: 'tax',            sequence: 52,  frequency: 'monthly', dueOffsetDays: 7,  isBlocking: false },

    // Reporting & review
    { xmlid: 'close.tmpl_tb_review',     code: 'tb_review',               name: 'Review trial balance',          category: 'review',         sequence: 60,  frequency: 'monthly', dueOffsetDays: 5,  isBlocking: true,  requiresEvidence: true },
    { xmlid: 'close.tmpl_pl_review',     code: 'pl_review',               name: 'Review P&L vs prior + budget',  category: 'review',         sequence: 62,  frequency: 'monthly', dueOffsetDays: 5,  isBlocking: false },
    { xmlid: 'close.tmpl_bs_review',     code: 'bs_review',               name: 'Review balance sheet movements', category: 'review',        sequence: 64,  frequency: 'monthly', dueOffsetDays: 5,  isBlocking: false },
    { xmlid: 'close.tmpl_cf_review',     code: 'cf_review',               name: 'Review cash-flow statement',    category: 'review',         sequence: 66,  frequency: 'monthly', dueOffsetDays: 5,  isBlocking: false },
    { xmlid: 'close.tmpl_exceptions',    code: 'exceptions_clear',        name: 'Clear all open exceptions',     category: 'review',         sequence: 70,  frequency: 'monthly', dueOffsetDays: 6,  isBlocking: true },

    // Sign-off
    { xmlid: 'close.tmpl_controller',    code: 'controller_signoff',      name: 'Controller sign-off',           category: 'sign_off',       sequence: 80,  frequency: 'monthly', dueOffsetDays: 6,  isBlocking: true,  requiresApproval: true },
    { xmlid: 'close.tmpl_cfo',           code: 'cfo_signoff',             name: 'CFO sign-off',                  category: 'sign_off',       sequence: 82,  frequency: 'monthly', dueOffsetDays: 7,  isBlocking: true,  requiresApproval: true },
    { xmlid: 'close.tmpl_soft_close',    code: 'soft_close',              name: 'Mark period soft-closed',       category: 'sign_off',       sequence: 90,  frequency: 'monthly', dueOffsetDays: 7,  isBlocking: true },
    { xmlid: 'close.tmpl_hard_close',    code: 'hard_close',              name: 'Hard-close (lock period)',      category: 'sign_off',       sequence: 95,  frequency: 'monthly', dueOffsetDays: 10, isBlocking: true,  requiresApproval: true },

    // Quarter / year-end extras
    { xmlid: 'close.tmpl_consol',        code: 'consolidation_run',       name: 'Run consolidation',             category: 'consolidation',  sequence: 100, frequency: 'quarterly', dueOffsetDays: 10, isBlocking: false },
    { xmlid: 'close.tmpl_ye_truing',     code: 'year_end_trueup',         name: 'Year-end true-up of accruals',  category: 'accruals',       sequence: 110, frequency: 'annual',    dueOffsetDays: 14, isBlocking: false },
  ],
}
