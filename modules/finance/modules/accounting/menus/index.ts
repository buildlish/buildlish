import type { MenuDefinition } from '@buildlish/core'

/**
 * Accounting menu — the single canonical tree that absorbs every
 * accounting-* submodule's leaves. Five top-level groups (Customers,
 * Vendors, Accounting, Reports, Configuration) host everything; the
 * submodules don't ship their own top-level groups — they inherit
 * into the right home here so finance users find features where they
 * expect them.
 */
export const menus: MenuDefinition[] = [
  // ───────────────────────── Customers ────────────────────────────
  {
    name: 'Customers',
    code: 'accounting_customers',
    icon: 'users',
    sequence: 10,
    children: [
      // Core
      { name: 'Customer invoices',       code: 'acc_customer_invoices',  model: 'Invoice',              view_type: 'list', icon: 'file-text',            sequence: 10 },
      { name: 'Credit notes',            code: 'acc_customer_credits',   model: 'Invoice',              view_type: 'list', icon: 'rotate-ccw',           sequence: 20 },
      { name: 'Receipts',                code: 'acc_receipts',           model: 'Payment',              view_type: 'list', icon: 'arrow-down-circle',    sequence: 30 },
      { name: 'Follow-ups',              code: 'acc_followups',          model: 'PaymentScheduleLine',  view_type: 'list', icon: 'mail-warning',         sequence: 40 },
      // accounting-payments-gateway
      { name: 'Payment sessions',        code: 'acc_payment_sessions',   model: 'PaymentSession',       view_type: 'list', icon: 'credit-card',          sequence: 50 },
      { name: 'Refund operations',       code: 'acc_payment_refund_ops', model: 'PaymentRefundOp',      view_type: 'list', icon: 'undo',                 sequence: 52 },
      { name: 'Payouts',                 code: 'acc_payouts',            model: 'Payout',               view_type: 'list', icon: 'piggy-bank',           sequence: 54 },
      // accounting-recurring
      { name: 'Subscriptions',           code: 'acc_subscriptions',      model: 'Subscription',         view_type: 'list', icon: 'repeat',               sequence: 60 },
      { name: 'Subscription items',      code: 'acc_subscription_items', model: 'SubscriptionItem',     view_type: 'list', icon: 'list',                 sequence: 62 },
      { name: 'Billing runs',            code: 'acc_billing_runs',       model: 'BillingRun',           view_type: 'list', icon: 'play-circle',          sequence: 64 },
      { name: 'Usage events',            code: 'acc_usage_events',       model: 'UsageEvent',           view_type: 'list', icon: 'activity',             sequence: 66 },
      // accounting-revenue
      { name: 'Revenue contracts',       code: 'acc_revenue_contracts',  model: 'RevenueContract',      view_type: 'list', icon: 'file-signature',       sequence: 70 },
      { name: 'Performance obligations', code: 'acc_perf_obligations',   model: 'PerformanceObligation',view_type: 'list', icon: 'target',               sequence: 72 },
      { name: 'Revenue allocations',     code: 'acc_revenue_allocations',model: 'RevenueAllocation',    view_type: 'list', icon: 'pie-chart',            sequence: 74 },
      { name: 'Recognition schedules',   code: 'acc_recog_schedules',    model: 'RecognitionSchedule',  view_type: 'list', icon: 'calendar-clock',       sequence: 76 },
      { name: 'Recognition steps',       code: 'acc_recog_steps',        model: 'RecognitionStep',      view_type: 'list', icon: 'list-checks',          sequence: 78 },
      // accounting-inbox
      { name: 'Inbox items',             code: 'acc_inbox_items',        model: 'InboxItem',            view_type: 'list', icon: 'inbox',                sequence: 80 },
      { name: 'Match candidates',        code: 'acc_match_candidates',   model: 'MatchCandidate',       view_type: 'list', icon: 'shuffle',              sequence: 82 },
    ],
  },

  // ───────────────────────── Vendors ──────────────────────────────
  {
    name: 'Vendors',
    code: 'accounting_vendors',
    icon: 'truck',
    sequence: 20,
    children: [
      // Core
      { name: 'Vendor bills',            code: 'acc_vendor_bills',       model: 'Invoice',                 view_type: 'list', icon: 'receipt',           sequence: 10 },
      { name: 'Vendor refunds',          code: 'acc_vendor_refunds',     model: 'Invoice',                 view_type: 'list', icon: 'rotate-ccw',        sequence: 20 },
      { name: 'Vendor payments',         code: 'acc_disbursements',      model: 'Payment',                 view_type: 'list', icon: 'arrow-up-circle',   sequence: 30 },
      // accounting-bill-pay
      { name: 'Vendor bank accounts',    code: 'acc_vendor_banks',       model: 'VendorBankRelationship',  view_type: 'list', icon: 'landmark',          sequence: 40 },
      { name: 'Payment runs',            code: 'acc_payment_runs',       model: 'PaymentRun',              view_type: 'list', icon: 'send',              sequence: 42 },
      { name: 'Payment instructions',    code: 'acc_payment_instructions',model:'PaymentInstruction',     view_type: 'list', icon: 'list-checks',       sequence: 44 },
      { name: 'Bank file exports',       code: 'acc_bank_file_exports',  model: 'BankFileExport',          view_type: 'list', icon: 'file-down',         sequence: 46 },
      // accounting-expense
      { name: 'Expense claims',          code: 'acc_expense_claims',     model: 'ExpenseClaim',            view_type: 'list', icon: 'wallet',            sequence: 50 },
      { name: 'Expense lines',           code: 'acc_expense_lines',      model: 'ExpenseLine',             view_type: 'list', icon: 'list',              sequence: 52 },
      { name: 'Expense approvals',       code: 'acc_expense_approvals',  model: 'ExpenseApproval',         view_type: 'list', icon: 'check-circle-2',    sequence: 54 },
      { name: 'Reimbursements',          code: 'acc_expense_reimburs',   model: 'ExpenseReimbursement',    view_type: 'list', icon: 'banknote',          sequence: 56 },
      { name: 'Corporate cards',         code: 'acc_expense_cards',      model: 'ExpenseCard',             view_type: 'list', icon: 'credit-card',       sequence: 58 },
      { name: 'Card transactions',       code: 'acc_expense_card_txns',  model: 'ExpenseCardTxn',          view_type: 'list', icon: 'receipt-text',      sequence: 60 },
    ],
  },

  // ───────────────────────── Accounting (core ledger) ─────────────
  {
    name: 'Accounting',
    code: 'accounting_main',
    icon: 'calculator',
    sequence: 30,
    children: [
      // Core ledger
      { name: 'Journal entries',         code: 'acc_journal_entries',    model: 'JournalEntry',     view_type: 'list',     icon: 'book',                   sequence: 10 },
      { name: 'Approval inbox',          code: 'acc_journal_approval',   model: 'JournalEntry',     view_id: 'acc_view.journal_approval_board', view_type: 'kanban',   icon: 'inbox',     sequence: 12 },
      { name: 'Journal calendar',        code: 'acc_journal_calendar',   model: 'JournalEntry',     view_id: 'acc_view.journal_calendar',       view_type: 'calendar', icon: 'calendar',  sequence: 14 },
      { name: 'Journal activity',        code: 'acc_journal_pivot',      model: 'JournalEntry',     view_id: 'acc_view.journal_pivot',          view_type: 'pivot',    icon: 'table',     sequence: 16 },
      { name: 'Journal trend',           code: 'acc_journal_graph',      model: 'JournalEntry',     view_id: 'acc_view.journal_graph',          view_type: 'graph',    icon: 'line-chart',sequence: 18 },
      { name: 'Journal items',           code: 'acc_journal_lines',      model: 'JournalLine',      view_type: 'list',     icon: 'list',                   sequence: 20 },
      { name: 'Account activity',        code: 'acc_journal_items_pvt',  model: 'JournalLine',      view_id: 'acc_view.journal_items_pivot',    view_type: 'pivot',    icon: 'table-2',   sequence: 22 },
      { name: 'Ledger entries',          code: 'acc_ledger_entries',     model: 'LedgerEntry',      view_type: 'list',     icon: 'history',                sequence: 24 },
      { name: 'Chart of accounts',       code: 'acc_chart',              model: 'Account',          view_type: 'list',     icon: 'list-tree',              sequence: 30 },
      { name: 'Analytic accounts',       code: 'acc_analytic',           model: 'AnalyticAccount',  view_type: 'list',     icon: 'pie-chart',              sequence: 32 },
      // Bank
      { name: 'Bank accounts',           code: 'acc_bank_accounts',      model: 'BankAccount',      view_type: 'list',     icon: 'credit-card',            sequence: 40 },
      { name: 'Bank statements',         code: 'acc_bank_statements',    model: 'BankStatement',    view_type: 'list',     icon: 'landmark',               sequence: 42 },
      { name: 'Bank txn lines',          code: 'acc_bank_lines',         model: 'BankStatementLine',view_type: 'list',     icon: 'list-checks',            sequence: 44 },
      { name: 'Bank connections',        code: 'acc_bank_connections',   model: 'BankConnection',   view_type: 'list',     icon: 'plug-zap',               sequence: 46 },
      { name: 'Bank sync runs',          code: 'acc_bank_sync_runs',     model: 'BankSyncRun',      view_type: 'list',     icon: 'refresh-cw',             sequence: 48 },
      { name: 'Reconciliation',          code: 'acc_recon',              model: 'Reconciliation',   view_type: 'list',     icon: 'circle-check',           sequence: 50 },
      { name: 'Match runs',              code: 'acc_match_runs',         model: 'MatchRun',         view_type: 'list',     icon: 'play-circle',            sequence: 52 },
      // Treasury
      { name: 'Cash positions',          code: 'acc_cash_positions',     model: 'CashPosition',     view_type: 'list',     icon: 'wallet-cards',           sequence: 60 },
      { name: 'FX hedges',               code: 'acc_fx_hedges',          model: 'FxHedge',          view_type: 'list',     icon: 'shield',                 sequence: 62 },
      { name: 'FX hedge legs',           code: 'acc_fx_hedge_legs',      model: 'FxHedgeLeg',       view_type: 'list',     icon: 'split',                  sequence: 63 },
      { name: 'Counterparty exposure',   code: 'acc_counterparty_exp',   model: 'CounterpartyExposure',view_type: 'list',  icon: 'gauge',                  sequence: 64 },
      // Capital assets
      { name: 'Capital assets',          code: 'acc_capital_assets',     model: 'CapitalAsset',     view_type: 'list',     icon: 'building',               sequence: 70 },
      { name: 'Depreciation plans',      code: 'acc_depr_plans',         model: 'DepreciationPlan', view_type: 'list',     icon: 'calendar-range',         sequence: 72 },
      { name: 'Depreciation steps',      code: 'acc_depr_steps',         model: 'DepreciationStep', view_type: 'list',     icon: 'list-checks',            sequence: 74 },
      { name: 'Asset events',            code: 'acc_asset_events',       model: 'AssetEvent',       view_type: 'list',     icon: 'activity',               sequence: 76 },
      // Leases
      { name: 'Leases',                  code: 'acc_leases',             model: 'Lease',            view_type: 'list',     icon: 'key-square',             sequence: 80 },
      { name: 'Lease schedules',         code: 'acc_lease_schedules',    model: 'LeaseSchedule',    view_type: 'list',     icon: 'calendar-clock',         sequence: 82 },
      { name: 'Lease payments',          code: 'acc_lease_payments',     model: 'LeasePayment',     view_type: 'list',     icon: 'banknote',               sequence: 84 },
      { name: 'Lease modifications',     code: 'acc_lease_mods',         model: 'LeaseModification',view_type: 'list',     icon: 'edit-3',                 sequence: 86 },
      // Debt
      { name: 'Debt instruments',        code: 'acc_debt_instruments',   model: 'DebtInstrument',   view_type: 'list',     icon: 'banknote',               sequence: 90 },
      { name: 'Debt schedules',          code: 'acc_debt_schedules',     model: 'DebtSchedule',     view_type: 'list',     icon: 'calendar-clock',         sequence: 92 },
      { name: 'Debt payments',           code: 'acc_debt_payments',      model: 'DebtPayment',      view_type: 'list',     icon: 'arrow-down-circle',      sequence: 94 },
      { name: 'Debt modifications',      code: 'acc_debt_modifications', model: 'DebtModification', view_type: 'list',     icon: 'edit-3',                 sequence: 96 },
      // Provisions
      { name: 'Provisions',              code: 'acc_provisions',         model: 'Provision',        view_type: 'list',     icon: 'shield-alert',           sequence: 100 },
      { name: 'Provision movements',     code: 'acc_provision_movements',model:'ProvisionMovement', view_type: 'list',     icon: 'list',                   sequence: 102 },
      { name: 'Provision runs',          code: 'acc_provision_runs',     model: 'ProvisionRun',     view_type: 'list',     icon: 'play-circle',            sequence: 104 },
      // Period close
      { name: 'Close runs',              code: 'acc_close_runs',         model: 'CloseRun',         view_type: 'list',     icon: 'calendar-check',         sequence: 110 },
      { name: 'Close tasks',             code: 'acc_close_tasks',        model: 'CloseTask',        view_type: 'list',     icon: 'check-circle-2',         sequence: 112 },
      { name: 'Close exceptions',        code: 'acc_close_exceptions',   model: 'CloseException',   view_type: 'list',     icon: 'alert-triangle',         sequence: 114 },
      // FX revaluation
      { name: 'FX revaluation runs',     code: 'acc_revaluation_runs',   model: 'RevaluationRun',   view_type: 'list',     icon: 'refresh-cw',             sequence: 120 },
      { name: 'FX revaluation lines',    code: 'acc_revaluation_lines',  model: 'RevaluationLine',  view_type: 'list',     icon: 'list',                   sequence: 122 },
      // Consolidation
      { name: 'Intercompany txns',       code: 'acc_intercompany_txns',  model: 'IntercompanyTransaction', view_type: 'list', icon: 'arrow-left-right',    sequence: 130 },
      { name: 'Eliminations',            code: 'acc_intercompany_elim',  model: 'IntercompanyElimination', view_type: 'list', icon: 'x-circle',            sequence: 132 },
      { name: 'Consolidation runs',      code: 'acc_consolidation_runs', model: 'ConsolidationRun', view_type: 'list',     icon: 'git-merge',              sequence: 134 },
      // Multi-book
      { name: 'Dual postings',           code: 'acc_dual_postings',      model: 'DualPosting',      view_type: 'list',     icon: 'copy',                   sequence: 140 },
      { name: 'Book close runs',         code: 'acc_book_close_runs',    model: 'BookCloseRun',     view_type: 'list',     icon: 'lock',                   sequence: 142 },
      // E-invoicing
      { name: 'E-invoice submissions',   code: 'acc_einvoice_subs',      model: 'EInvoiceSubmission',view_type: 'list',    icon: 'file-check-2',           sequence: 150 },
      { name: 'E-invoice audit log',     code: 'acc_einvoice_audit',     model: 'EInvoiceAuditLog', view_type: 'list',     icon: 'shield-check',           sequence: 152 },
      // Tax returns
      { name: 'Tax returns',             code: 'acc_tax_returns',        model: 'TaxReturn',        view_type: 'list',     icon: 'file-spreadsheet',       sequence: 160 },
      { name: 'Tax return lines',        code: 'acc_tax_return_lines',   model: 'TaxReturnLine',    view_type: 'list',     icon: 'list',                   sequence: 162 },
      { name: 'Tax return submissions',  code: 'acc_tax_return_subs',    model: 'TaxReturnSubmission',view_type: 'list',   icon: 'send',                   sequence: 164 },
      { name: 'Tax return adjustments',  code: 'acc_tax_return_adj',     model: 'TaxReturnAdjustment',view_type: 'list',   icon: 'edit-3',                 sequence: 166 },
      // Approvals
      { name: 'Approval runs',           code: 'acc_approval_runs',      model: 'ApprovalRun',      view_type: 'list',     icon: 'inbox',                  sequence: 170 },
      { name: 'Approval steps',          code: 'acc_approval_steps',     model: 'ApprovalStep',     view_type: 'list',     icon: 'list-checks',            sequence: 172 },
      { name: 'Approval actions',        code: 'acc_approval_actions',   model: 'ApprovalAction',   view_type: 'list',     icon: 'history',                sequence: 174 },
    ],
  },

  // ───────────────────────── Reports ──────────────────────────────
  {
    name: 'Reports',
    code: 'accounting_reports',
    icon: 'bar-chart-2',
    sequence: 80,
    children: [
      // Core
      { name: 'Trial balance',           code: 'acc_rep_tb',             model: 'Account',          view_id: 'acc_report.trial_balance',    view_type: 'list',  icon: 'scale',          sequence: 10 },
      { name: 'General ledger',          code: 'acc_rep_gl',             model: 'JournalLine',      view_id: 'acc_report.general_ledger',   view_type: 'list',  icon: 'book-open',      sequence: 20 },
      { name: 'Profit & loss',           code: 'acc_rep_pl',             model: 'JournalLine',      view_id: 'acc_report.profit_loss',      view_type: 'pivot', icon: 'trending-up',    sequence: 30 },
      { name: 'Balance sheet',           code: 'acc_rep_bs',             model: 'Account',          view_id: 'acc_report.balance_sheet',    view_type: 'pivot', icon: 'columns',        sequence: 40 },
      { name: 'Cash flow',               code: 'acc_rep_cf',             model: 'JournalLine',      view_id: 'acc_report.cash_flow',        view_type: 'pivot', icon: 'banknote',       sequence: 50 },
      { name: 'AR aging',                code: 'acc_rep_ar',             model: 'Invoice',          view_id: 'acc_report.ar_aging',         view_type: 'pivot', icon: 'clock',          sequence: 60 },
      { name: 'AP aging',                code: 'acc_rep_ap',             model: 'Invoice',          view_id: 'acc_report.ap_aging',         view_type: 'pivot', icon: 'clock-arrow-down', sequence: 70 },
      { name: 'Sales by partner',        code: 'acc_rep_sbp',            model: 'Invoice',          view_id: 'acc_report.sales_by_partner', view_type: 'pivot', icon: 'pie-chart',      sequence: 80 },
      // accounting-budgets
      { name: 'Budgets',                 code: 'acc_budgets',            model: 'Budget',           view_type: 'list',                                          icon: 'trending-up',    sequence: 100 },
      { name: 'Budget lines',            code: 'acc_budget_lines',       model: 'BudgetLine',       view_type: 'list',                                          icon: 'list',           sequence: 102 },
      { name: 'Budget revisions',        code: 'acc_budget_revs',        model: 'BudgetRevision',   view_type: 'list',                                          icon: 'git-branch',     sequence: 104 },
      // accounting-cashflow
      { name: 'Cashflow forecasts',      code: 'acc_cashflow_fc',        model: 'CashflowForecast', view_type: 'list',                                          icon: 'line-chart',     sequence: 110 },
      { name: 'Cashflow projections',    code: 'acc_cashflow_proj',      model: 'CashflowProjection',view_type: 'list',                                         icon: 'list',           sequence: 112 },
      { name: 'Cashflow scenarios',      code: 'acc_cashflow_scen',      model: 'CashflowScenario', view_type: 'list',                                          icon: 'shuffle',        sequence: 114 },
      { name: 'Cashflow signals',        code: 'acc_cashflow_signals',   model: 'CashflowSignal',   view_type: 'list',                                          icon: 'activity',       sequence: 116 },
      // accounting-treasury
      { name: 'Liquidity forecasts',     code: 'acc_liquidity_fc',       model: 'LiquidityForecast',view_type: 'list',                                          icon: 'gauge',          sequence: 120 },
      // accounting-stats
      { name: 'Statistical accounts',    code: 'acc_stat_accounts',      model: 'StatisticalAccount',view_type: 'list',                                         icon: 'activity',       sequence: 130 },
      { name: 'Statistical entries',     code: 'acc_stat_entries',       model: 'StatisticalEntry', view_type: 'list',                                          icon: 'list',           sequence: 132 },
      { name: 'Statistical series',      code: 'acc_stat_series',        model: 'StatisticalSeries',view_type: 'list',                                          icon: 'sparkles',       sequence: 134 },
      // accounting-debt covenants
      { name: 'Covenant tests',          code: 'acc_covenant_tests',     model: 'DebtCovenantTest', view_type: 'list',                                          icon: 'check-circle-2', sequence: 140 },
    ],
  },

  // ───────────────────────── Configuration ────────────────────────
  {
    name: 'Configuration',
    code: 'accounting_config',
    icon: 'settings',
    sequence: 90,
    children: [
      // Core CoA / journals
      { name: 'Account types',           code: 'acc_account_types',      model: 'AccountType',          view_type: 'list', icon: 'shapes',                  sequence: 10 },
      { name: 'Account purposes',        code: 'acc_account_purposes',   model: 'AccountPurpose',       view_type: 'list', icon: 'target',                  sequence: 20 },
      { name: 'Journals',                code: 'acc_journals',           model: 'Journal',              view_type: 'list', icon: 'book-open',               sequence: 30 },
      { name: 'Taxes',                   code: 'acc_taxes',              model: 'Tax',                  view_type: 'list', icon: 'percent',                 sequence: 40 },
      { name: 'Tax groups',              code: 'acc_tax_groups',         model: 'TaxGroup',             view_type: 'list', icon: 'layers',                  sequence: 50 },
      { name: 'Fiscal years',            code: 'acc_fiscal_years',       model: 'FiscalYear',           view_type: 'list', icon: 'calendar',                sequence: 60 },
      { name: 'Periods',                 code: 'acc_periods',            model: 'AccountingPeriod',     view_type: 'list', icon: 'calendar-days',           sequence: 70 },
      { name: 'Payment terms',           code: 'acc_payment_terms',      model: 'PaymentTerm',          view_type: 'list', icon: 'clock',                   sequence: 80 },
      { name: 'Fiscal positions',        code: 'acc_fiscal_positions',   model: 'FiscalPosition',       view_type: 'list', icon: 'map',                     sequence: 90 },
      { name: 'Currency rates',          code: 'acc_currency_rates',     model: 'CurrencyRate',         view_type: 'list', icon: 'arrow-left-right',        sequence: 100 },
      { name: 'Follow-up actions',       code: 'acc_followup_actions',   model: 'FollowupAction',       view_type: 'list', icon: 'workflow',                sequence: 110 },
      // Approvals
      { name: 'Approval policies',       code: 'acc_approval_policies',  model: 'ApprovalPolicy',       view_type: 'list', icon: 'shield-check',            sequence: 120 },
      { name: 'Approval delegations',    code: 'acc_approval_delegations',model:'ApprovalDelegation',   view_type: 'list', icon: 'user-cog',                sequence: 122 },
      // Match rules
      { name: 'Match rules',             code: 'acc_match_rules',        model: 'MatchRule',            view_type: 'list', icon: 'wand-2',                  sequence: 130 },
      // Banking
      { name: 'Bank institutions',       code: 'acc_bank_institutions',  model: 'BankInstitution',      view_type: 'list', icon: 'building-2',              sequence: 140 },
      // Payments gateway
      { name: 'Payment providers',       code: 'acc_payment_providers',  model: 'PaymentProvider',      view_type: 'list', icon: 'credit-card',             sequence: 150 },
      { name: 'Processor accounts',      code: 'acc_processor_accounts', model: 'ProcessorAccount',     view_type: 'list', icon: 'plug',                    sequence: 152 },
      // Inbox
      { name: 'Inbox connections',       code: 'acc_inbox_connections',  model: 'InboxConnection',      view_type: 'list', icon: 'mail',                    sequence: 160 },
      { name: 'Inbox blocklist',         code: 'acc_inbox_blocklist',    model: 'InboxBlocklist',       view_type: 'list', icon: 'shield-x',                sequence: 162 },
      // Recurring
      { name: 'Recurring plans',         code: 'acc_recurring_plans',    model: 'RecurringPlan',        view_type: 'list', icon: 'repeat',                  sequence: 170 },
      { name: 'Recurring plan items',    code: 'acc_recurring_items',    model: 'RecurringPlanItem',    view_type: 'list', icon: 'list',                    sequence: 172 },
      // Provisions
      { name: 'Provision templates',     code: 'acc_provision_templates',model:'ProvisionTemplate',     view_type: 'list', icon: 'shield-alert',            sequence: 180 },
      // Multi-book
      { name: 'Books',                   code: 'acc_books',              model: 'AccountingBook',       view_type: 'list', icon: 'book-marked',             sequence: 190 },
      { name: 'Book policies',           code: 'acc_book_policies',      model: 'BookPolicy',           view_type: 'list', icon: 'file-cog',                sequence: 192 },
      { name: 'Book mappings',           code: 'acc_book_mappings',      model: 'BookMapping',          view_type: 'list', icon: 'shuffle',                 sequence: 194 },
      // Consolidation
      { name: 'Consolidation groups',    code: 'acc_consol_groups',      model: 'ConsolidationGroup',   view_type: 'list', icon: 'group',                   sequence: 200 },
      { name: 'Consolidation maps',      code: 'acc_consol_maps',        model: 'ConsolidationMap',     view_type: 'list', icon: 'map',                     sequence: 202 },
      { name: 'FX translation rates',    code: 'acc_fx_trans_rates',     model: 'FxTranslationRate',    view_type: 'list', icon: 'arrow-left-right',        sequence: 204 },
      // E-invoicing
      { name: 'E-invoice certificates',  code: 'acc_einvoice_certs',     model: 'EInvoiceCertificate',  view_type: 'list', icon: 'shield-check',            sequence: 210 },
      // Tax templates
      { name: 'Tax return templates',    code: 'acc_tax_return_templates',model:'TaxReturnTemplate',    view_type: 'list', icon: 'file-spreadsheet',        sequence: 220 },
      // Close templates
      { name: 'Close task templates',    code: 'acc_close_task_templates',model:'CloseTaskTemplate',    view_type: 'list', icon: 'list-checks',             sequence: 230 },
      // Debt covenants
      { name: 'Debt covenants',          code: 'acc_debt_covenants',     model: 'DebtCovenant',         view_type: 'list', icon: 'shield',                  sequence: 240 },
      // Expense policies
      { name: 'Expense policies',        code: 'acc_expense_policies',   model: 'ExpensePolicy',        view_type: 'list', icon: 'shield-check',            sequence: 250 },
      // Treasury
      { name: 'Cash pools',              code: 'acc_cash_pools',         model: 'CashPool',             view_type: 'list', icon: 'droplets',                sequence: 260 },
      { name: 'Cash sweep rules',        code: 'acc_sweep_rules',        model: 'CashSweepRule',        view_type: 'list', icon: 'workflow',                sequence: 262 },
    ],
  },
]
