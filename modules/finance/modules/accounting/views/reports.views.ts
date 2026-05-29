/**
 * Financial reports — pivot/list views over JournalLine, Account, and
 * Invoice. The renderer treats `type: 'pivot' | 'list'` differently:
 *  • Pivot views need rowFields / colFields / measureFields.
 *  • List views with default groupBy render as drill-down tables.
 */

const moneyField = (string: string) => ({ type: 'decimal', string, widget: 'monetary' })

export const reportViews = [
  // ─── Trial Balance ─────────────────────────────────────────────────
  {
    id: 'acc_report.trial_balance',
    name: 'Trial Balance',
    model: 'Account',
    type: 'list',
    module: 'accounting',
    is_default: false,
    definition: {
      id: 'acc_report.trial_balance',
      name: 'Trial Balance',
      type: 'list',
      model: 'Account',
      orderBy: ['code'],
      search: true, create: false, edit: false, delete: false,
      fields: {
        code:            { type: 'string',  string: 'Code' },
        name:            { type: 'string',  string: 'Account' },
        accountTypeId:   { type: 'many2one', string: 'Type', reference: 'acc_account_types' },
        debitTotal:      moneyField('Debit'),
        creditTotal:     moneyField('Credit'),
        realtimeBalance: moneyField('Balance'),
      },
      filters: [
        { id: 'with_movement', name: 'With movement', domain: ['|', ['debitTotal', '>', 0], ['creditTotal', '>', 0]] },
        { id: 'non_zero',      name: 'Non-zero balance', domain: [['realtimeBalance', '!=', 0]] },
        { id: 'active',        name: 'Active', domain: [['isActive', '=', true]] },
      ],
    },
  },

  // ─── General Ledger (all journal items, drillable) ─────────────────
  {
    id: 'acc_report.general_ledger',
    name: 'General Ledger',
    model: 'JournalLine',
    type: 'list',
    module: 'accounting',
    is_default: false,
    definition: {
      id: 'acc_report.general_ledger',
      name: 'General Ledger',
      type: 'list',
      model: 'JournalLine',
      orderBy: ['accountId', 'entryDate'],
      search: true, create: false, edit: false, delete: false,
      fields: {
        entryDate:    { type: 'date',     string: 'Date' },
        accountId:    { type: 'many2one', string: 'Account',  reference: 'acc_accounts' },
        partnerId:    { type: 'many2one', string: 'Partner',  reference: 'contacts' },
        description:  { type: 'string',   string: 'Description' },
        debit:        moneyField('Debit'),
        credit:       moneyField('Credit'),
        currencyCode: { type: 'string',   string: 'Cur' },
        currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

      },
      filters: [
        { id: 'this_month',   name: 'This month',   domain: [['entryDate', '>=', '__month_start__'], ['entryDate', '<=', '__month_end__']] },
        { id: 'this_quarter', name: 'This quarter', domain: [['entryDate', '>=', '__quarter_start__'], ['entryDate', '<=', '__quarter_end__']] },
        { id: 'this_year',    name: 'This year',    domain: [['entryDate', '>=', '__year_start__'], ['entryDate', '<=', '__year_end__']] },
      ],
    },
  },

  // ─── P&L by month (pivot) ──────────────────────────────────────────
  {
    id: 'acc_report.profit_loss',
    name: 'Profit & Loss',
    model: 'JournalLine',
    type: 'pivot',
    module: 'accounting',
    is_default: false,
    definition: {
      id: 'acc_report.profit_loss',
      name: 'Profit & Loss',
      type: 'pivot',
      model: 'JournalLine',
      rowFields: ['accountId'],
      colFields: ['entryDate:month'],
      measureFields: [
        { field: 'credit', aggregator: 'sum', label: 'Income (Cr)' },
        { field: 'debit',  aggregator: 'sum', label: 'Expense (Dr)' },
      ],
      fields: {
        accountId:  { type: 'many2one', string: 'Account', reference: 'acc_accounts' },
        entryDate:  { type: 'date',     string: 'Period' },
        debit:      moneyField('Debit'),
        credit:     moneyField('Credit'),
      },
      // Only income + expense accounts via account type category prefix.
      // Tenants override the filter to match their CoA.
      filters: [
        { id: 'thisper',  name: 'This period', domain: [['entryDate', '>=', '__month_start__']] },
        { id: 'thisyear', name: 'This year',   domain: [['entryDate', '>=', '__year_start__']] },
      ],
    },
  },

  // ─── Balance Sheet (pivot — accounts by category) ──────────────────
  {
    id: 'acc_report.balance_sheet',
    name: 'Balance Sheet',
    model: 'Account',
    type: 'pivot',
    module: 'accounting',
    is_default: false,
    definition: {
      id: 'acc_report.balance_sheet',
      name: 'Balance Sheet',
      type: 'pivot',
      model: 'Account',
      rowFields: ['accountTypeId', 'code'],
      colFields: [],
      measureFields: [
        { field: 'realtimeBalance', aggregator: 'sum', label: 'Balance' },
      ],
      fields: {
        code:            { type: 'string',  string: 'Code' },
        accountTypeId:   { type: 'many2one', string: 'Type', reference: 'acc_account_types' },
        realtimeBalance: moneyField('Balance'),
      },
      filters: [
        { id: 'with_balance', name: 'With balance', domain: [['realtimeBalance', '!=', 0]] },
      ],
    },
  },

  // ─── AR Aging ─────────────────────────────────────────────────────
  {
    id: 'acc_report.ar_aging',
    name: 'AR Aging',
    model: 'Invoice',
    type: 'pivot',
    module: 'accounting',
    is_default: false,
    definition: {
      id: 'acc_report.ar_aging',
      name: 'AR Aging',
      type: 'pivot',
      model: 'Invoice',
      rowFields: ['partnerId'],
      colFields: ['dueDate:bucket'],
      measureFields: [
        { field: 'dueAmount', aggregator: 'sum', label: 'Due amount' },
      ],
      fields: {
        partnerId:  { type: 'many2one', string: 'Customer', reference: 'contacts' },
        dueDate:    { type: 'date',     string: 'Due date' },
        dueAmount:  moneyField('Due'),
      },
      filters: [
        { id: 'open', name: 'Open (default)', domain: [['documentType', '=', 'sales_invoice'], ['state', 'in', ['open', 'partial', 'overdue']]], default: true },
      ],
    },
  },

  // ─── AP Aging ─────────────────────────────────────────────────────
  {
    id: 'acc_report.ap_aging',
    name: 'AP Aging',
    model: 'Invoice',
    type: 'pivot',
    module: 'accounting',
    is_default: false,
    definition: {
      id: 'acc_report.ap_aging',
      name: 'AP Aging',
      type: 'pivot',
      model: 'Invoice',
      rowFields: ['partnerId'],
      colFields: ['dueDate:bucket'],
      measureFields: [
        { field: 'dueAmount', aggregator: 'sum', label: 'Due amount' },
      ],
      fields: {
        partnerId:  { type: 'many2one', string: 'Vendor', reference: 'contacts' },
        dueDate:    { type: 'date',     string: 'Due date' },
        dueAmount:  moneyField('Due'),
      },
      filters: [
        { id: 'open', name: 'Open (default)', domain: [['documentType', '=', 'vendor_bill'], ['state', 'in', ['open', 'partial', 'overdue']]], default: true },
      ],
    },
  },

  // ─── Cash Flow (rollup of cash + bank accounts) ────────────────────
  {
    id: 'acc_report.cash_flow',
    name: 'Cash Flow',
    model: 'JournalLine',
    type: 'pivot',
    module: 'accounting',
    is_default: false,
    definition: {
      id: 'acc_report.cash_flow',
      name: 'Cash Flow',
      type: 'pivot',
      model: 'JournalLine',
      rowFields: ['accountId'],
      colFields: ['entryDate:month'],
      measureFields: [
        { field: 'debit',  aggregator: 'sum', label: 'In' },
        { field: 'credit', aggregator: 'sum', label: 'Out' },
      ],
      fields: {
        accountId: { type: 'many2one', string: 'Cash account', reference: 'acc_accounts' },
        entryDate: { type: 'date',     string: 'Period' },
        debit:     moneyField('In'),
        credit:    moneyField('Out'),
      },
      filters: [
        { id: 'thisyear', name: 'This year', domain: [['entryDate', '>=', '__year_start__']] },
      ],
    },
  },

  // ─── Journal entries — calendar view by entry date ─────────────────
  {
    id: 'acc_view.journal_calendar',
    name: 'Journal Calendar',
    model: 'JournalEntry',
    type: 'calendar',
    module: 'accounting',
    is_default: false,
    definition: {
      id: 'acc_view.journal_calendar',
      name: 'Journal Calendar',
      type: 'calendar',
      model: 'JournalEntry',
      startField: 'entryDate',
      colorField: 'state',
      titleField: 'name',
      fields: {
        name:        { type: 'string',  string: 'Entry #' },
        entryDate:   { type: 'date',    string: 'Date' },
        journalId:   { type: 'many2one', string: 'Journal', reference: 'acc_journals' },
        state:       { type: 'enum',    string: 'State' },
        totalDebit:  moneyField('Debit'),
        totalCredit: moneyField('Credit'),
      },
      filters: [
        { id: 'posted',  name: 'Posted',  domain: [['state', '=', 'posted']], default: true },
        { id: 'draft',   name: 'Draft',   domain: [['state', '=', 'draft']] },
        { id: 'anomaly', name: 'AI anomalies', domain: [['aiAnomalyScore', '>=', 0.7]] },
      ],
    },
  },

  // ─── Journal entries — pivot by journal × month ────────────────────
  {
    id: 'acc_view.journal_pivot',
    name: 'Journal Activity',
    model: 'JournalEntry',
    type: 'pivot',
    module: 'accounting',
    is_default: false,
    definition: {
      id: 'acc_view.journal_pivot',
      name: 'Journal Activity',
      type: 'pivot',
      model: 'JournalEntry',
      rowFields: ['journalId'],
      colFields: ['entryDate:month'],
      measureFields: [
        { field: 'totalDebit',  aggregator: 'sum', label: 'Debit total' },
        { field: 'totalCredit', aggregator: 'sum', label: 'Credit total' },
      ],
      fields: {
        journalId:   { type: 'many2one', string: 'Journal', reference: 'acc_journals' },
        entryDate:   { type: 'date',     string: 'Period' },
        totalDebit:  moneyField('Debit'),
        totalCredit: moneyField('Credit'),
      },
      filters: [
        { id: 'posted',  name: 'Posted only', domain: [['state', '=', 'posted']], default: true },
        { id: 'thisyear',name: 'This year',   domain: [['entryDate', '>=', '__year_start__']] },
      ],
    },
  },

  // ─── Journal entries — graph (timeline of debit vs credit) ─────────
  {
    id: 'acc_view.journal_graph',
    name: 'Journal Trend',
    model: 'JournalEntry',
    type: 'graph',
    module: 'accounting',
    is_default: false,
    definition: {
      id: 'acc_view.journal_graph',
      name: 'Journal Trend',
      type: 'graph',
      model: 'JournalEntry',
      chartType: 'line',
      xField: 'entryDate:month',
      yFields: [
        { field: 'totalDebit',  aggregator: 'sum', label: 'Debits' },
        { field: 'totalCredit', aggregator: 'sum', label: 'Credits' },
      ],
      groupBy: 'journalId',
      fields: {
        journalId:   { type: 'many2one', string: 'Journal', reference: 'acc_journals' },
        entryDate:   { type: 'date',     string: 'Date' },
        totalDebit:  moneyField('Debit'),
        totalCredit: moneyField('Credit'),
      },
      filters: [
        { id: 'posted',   name: 'Posted',   domain: [['state', '=', 'posted']], default: true },
        { id: 'thisyear', name: 'This year',domain: [['entryDate', '>=', '__year_start__']] },
      ],
    },
  },

  // ─── Journal entries — approval inbox (board grouped by state) ─────
  {
    id: 'acc_view.journal_approval_board',
    name: 'Approval Inbox',
    model: 'JournalEntry',
    type: 'kanban',
    module: 'accounting',
    is_default: false,
    definition: {
      id: 'acc_view.journal_approval_board',
      name: 'Approval Inbox',
      type: 'kanban',
      model: 'JournalEntry',
      groupBy: 'state',
      limit: 50,
      fields: {
        name:           { type: 'string',   string: 'Entry #' },
        journalId:      { type: 'many2one', string: 'Journal',  reference: 'acc_journals' },
        entryDate:      { type: 'date',     string: 'Date' },
        totalDebit:     moneyField('Debit'),
        aiAnomalyScore: { type: 'decimal',  string: 'AI score' },
      },
      card: { header: 'name', subtitle: 'journalId', colorField: 'aiAnomalyScore', bodyFields: ['entryDate', 'totalDebit', 'aiAnomalyScore'] },
      filters: [
        { id: 'pending',  name: 'Pending review', domain: [['state', '=', 'draft']], default: true },
        { id: 'anomaly',  name: 'AI flagged',     domain: [['aiAnomalyScore', '>=', 0.7]] },
        { id: 'today',    name: 'Today',          domain: [['entryDate', '=', '__today__']] },
      ],
    },
  },

  // ─── Journal items — pivot by account × period ─────────────────────
  {
    id: 'acc_view.journal_items_pivot',
    name: 'Account Activity',
    model: 'JournalLine',
    type: 'pivot',
    module: 'accounting',
    is_default: false,
    definition: {
      id: 'acc_view.journal_items_pivot',
      name: 'Account Activity',
      type: 'pivot',
      model: 'JournalLine',
      rowFields: ['accountId', 'partnerId'],
      colFields: ['entryDate:month'],
      measureFields: [
        { field: 'debit',  aggregator: 'sum', label: 'Debit' },
        { field: 'credit', aggregator: 'sum', label: 'Credit' },
      ],
      fields: {
        accountId:  { type: 'many2one', string: 'Account',  reference: 'acc_accounts' },
        partnerId:  { type: 'many2one', string: 'Partner',  reference: 'contacts' },
        entryDate:  { type: 'date',     string: 'Period' },
        debit:      moneyField('Debit'),
        credit:     moneyField('Credit'),
      },
      filters: [
        { id: 'thisyear', name: 'This year', domain: [['entryDate', '>=', '__year_start__']] },
      ],
    },
  },

  // ─── Sales by Salesperson (analytic) ───────────────────────────────
  {
    id: 'acc_report.sales_by_partner',
    name: 'Sales by Partner',
    model: 'Invoice',
    type: 'pivot',
    module: 'accounting',
    is_default: false,
    definition: {
      id: 'acc_report.sales_by_partner',
      name: 'Sales by Partner',
      type: 'pivot',
      model: 'Invoice',
      rowFields: ['partnerId'],
      colFields: ['invoiceDate:month'],
      measureFields: [
        { field: 'untaxedAmount', aggregator: 'sum', label: 'Untaxed' },
        { field: 'totalAmount',   aggregator: 'sum', label: 'Total' },
      ],
      fields: {
        partnerId:     { type: 'many2one', string: 'Partner', reference: 'contacts' },
        invoiceDate:   { type: 'date',     string: 'Date' },
        untaxedAmount: moneyField('Untaxed'),
        totalAmount:   moneyField('Total'),
      },
      filters: [
        { id: 'sales_only', name: 'Sales only', domain: [['documentType', '=', 'sales_invoice'], ['state', 'not in', ['draft', 'cancelled']]], default: true },
      ],
    },
  },
]
