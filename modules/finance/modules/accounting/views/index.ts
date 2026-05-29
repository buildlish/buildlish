import { reportViews } from './reports.views'

/**
 * Accounting views — list, form, kanban for every model in the module.
 *
 * Designed to feel cleaner than Odoo/ERPNext:
 *   • Forms are tab-grouped so they fit a 13" laptop without scrolling.
 *   • Lists default to the most recent and the most relevant filter.
 *   • Filters are pre-loaded for the workflows accountants actually do:
 *     unpaid, overdue, draft-awaiting-post, this-period, my-entries.
 *   • Smart buttons surface cross-model context (Account → Lines → Entries).
 */

type ViewFieldMap = Record<string, any>
type FormLayout = { header?: any[]; tabs?: Array<{ name: string; groups: any[] }> }
type SmartButton = { label: string; icon?: string; model: string; domain: any[] }
type KanbanOpts = {
  groupBy: string
  cardFields?: string[]
  colorField?: string
  header?: string
  subtitle?: string
}

const buildHeader = (smartButtons?: SmartButton[], actions?: string[]) => {
  if (!smartButtons && !actions) return undefined
  const h: any = {}
  if (smartButtons) h.smartButtons = smartButtons
  if (actions) h.actions = actions
  return h
}

const auto = (
  id: string,
  model: string,
  cols: ViewFieldMap,
  opts?: {
    orderBy?: string[]
    filters?: any[]
    formLayout?: FormLayout
    smartButtons?: SmartButton[]
    actions?: string[]
    listActions?: string[]
    kanban?: KanbanOpts
  },
) => {
  const out: any[] = [
    {
      id: `${id}.list`, name: id, model, type: 'list', module: 'accounting', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.name ? ['name'] : cols.code ? ['code'] : ['-createdAt']),
        fields: cols,
        filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'accounting', is_default: true,
      definition: {
        id: `${id}.form`, name: id, type: 'form', model, edit: true,
        ...(buildHeader(opts?.smartButtons, opts?.actions) ? { header: buildHeader(opts?.smartButtons, opts?.actions) } : {}),
        fields: cols,
        layout: opts?.formLayout || { tabs: [{ name: 'Details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] },
      },
    },
  ]
  if (opts?.kanban) {
    const k = opts.kanban
    const cardFields = k.cardFields ?? Object.keys(cols).slice(0, 5)
    const kanbanCols: ViewFieldMap = {}
    for (const f of cardFields) if (cols[f]) kanbanCols[f] = cols[f]
    out.push({
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'accounting', is_default: false,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy,
        limit: 30,
        fields: kanbanCols,
        card: {
          header: k.header ?? cardFields[0],
          subtitle: k.subtitle,
          colorField: k.colorField ?? k.groupBy,
          bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle),
        },
      },
    })
  }
  return out
}

// ─────────────────────────────────────────────────────────────────────────
// Chart of Accounts
// ─────────────────────────────────────────────────────────────────────────
const accountTypeFields: ViewFieldMap = {
  code:             { type: 'string',  string: 'Code' },
  name:             { type: 'string',  string: 'Name' },
  nature:           { type: 'enum',    string: 'Nature' },
  category:         { type: 'enum',    string: 'Category' },
  inBalanceSheet:   { type: 'boolean', string: 'On Balance Sheet' },
  inIncomeStatement:{ type: 'boolean', string: 'On Income Statement' },
  inCashFlow:       { type: 'boolean', string: 'On Cash Flow' },
  sequence:         { type: 'integer', string: 'Seq' },
}

const accountFields: ViewFieldMap = {
  code:           { type: 'string',   string: 'Code' },
  name:           { type: 'string',   string: 'Name' },
  accountTypeId:  { type: 'many2one', string: 'Type',     reference: 'acc_account_types' },
  parentId:       { type: 'many2one', string: 'Parent',   reference: 'acc_accounts' },
  isGroup:        { type: 'boolean',  string: 'Group' },
  reconcile:      { type: 'boolean',  string: 'Reconcilable' },
  deprecated:     { type: 'boolean',  string: 'Deprecated' },
  currencyCode:   { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  realtimeBalance:{ type: 'decimal',  string: 'Balance',  readonly: true },
  debitTotal:     { type: 'decimal',  string: 'Debit',    readonly: true },
  creditTotal:    { type: 'decimal',  string: 'Credit',   readonly: true },
  isActive:       { type: 'boolean',  string: 'Active' },
  description:    { type: 'text',     string: 'Description' },
  sequence:       { type: 'integer',  string: 'Seq' },
  tags:           { type: 'tags',     string: 'Tags' },
}

const accountPurposeFields: ViewFieldMap = {
  code:               { type: 'string',   string: 'Purpose code' },
  name:               { type: 'string',   string: 'Name' },
  accountId:          { type: 'many2one', string: 'Account', reference: 'acc_accounts' },
  priority:           { type: 'integer',  string: 'Priority' },
  partnerId:          { type: 'many2one', string: 'Partner', reference: 'contacts' },
  productCategoryId:  { type: 'many2one', string: 'Product category', reference: 'product_categories' },
  branchId:           { type: 'string',   string: 'Branch' },
  departmentId:       { type: 'string',   string: 'Department' },
  currencyCode:       { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  isActive:           { type: 'boolean',  string: 'Active' },
  description:        { type: 'text',     string: 'Description' },
}

// ─────────────────────────────────────────────────────────────────────────
// Journals / Entries / Lines
// ─────────────────────────────────────────────────────────────────────────
const journalFields: ViewFieldMap = {
  code:                  { type: 'string',   string: 'Code' },
  name:                  { type: 'string',   string: 'Name' },
  journalType:           { type: 'enum',     string: 'Type' },
  sequencePrefix:        { type: 'string',   string: 'Prefix' },
  defaultDebitAccountId: { type: 'many2one', string: 'Default debit',  reference: 'acc_accounts' },
  defaultCreditAccountId:{ type: 'many2one', string: 'Default credit', reference: 'acc_accounts' },
  currencyCode:          { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  bankAccountNumber:     { type: 'string',   string: 'Bank account' },
  bankBic:               { type: 'string',   string: 'BIC' },
  color:                 { type: 'color',    string: 'Color' },
  sequence:              { type: 'integer',  string: 'Seq' },
  isActive:              { type: 'boolean',  string: 'Active' },
}

const journalEntryFields: ViewFieldMap = {
  name:              { type: 'string',   string: 'Entry #' },
  reference:         { type: 'string',   string: 'Reference' },
  journalId:         { type: 'many2one', string: 'Journal',  reference: 'acc_journals' },
  periodId:          { type: 'many2one', string: 'Period',   reference: 'acc_accounting_periods' },
  entryDate:         { type: 'date',     string: 'Date' },
  state:             { type: 'enum',     string: 'State' },
  totalDebit:        { type: 'decimal',  string: 'Debit' },
  totalCredit:       { type: 'decimal',  string: 'Credit' },
  currencyCode:      { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  postedAt:          { type: 'datetime', string: 'Posted at',  readonly: true },
  sourceModel:       { type: 'string',   string: 'Source model' },
  aiAnomalyScore:    { type: 'decimal',  string: 'AI anomaly',  readonly: true },
  narration:         { type: 'text',     string: 'Narration' },
  aiNotes:           { type: 'text',     string: 'AI notes',    readonly: true },
}

const journalLineFields: ViewFieldMap = {
  entryId:            { type: 'many2one', string: 'Entry',    reference: 'acc_journal_entries' },
  accountId:          { type: 'many2one', string: 'Account',  reference: 'acc_accounts' },
  partnerId:          { type: 'many2one', string: 'Partner',  reference: 'contacts' },
  entryDate:          { type: 'date',     string: 'Date' },
  description:        { type: 'string',   string: 'Description' },
  debit:              { type: 'decimal',  string: 'Debit' },
  credit:             { type: 'decimal',  string: 'Credit' },
  currencyCode:       { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  analyticAccountId:  { type: 'many2one', string: 'Analytic', reference: 'acc_analytic_accounts' },
  taxId:              { type: 'many2one', string: 'Tax',      reference: 'acc_taxes' },
  reconciledAt:       { type: 'datetime', string: 'Reconciled at', readonly: true },
  projectId:          { type: 'string',   string: 'Project' },
  departmentId:       { type: 'string',   string: 'Department' },
  campaignId:         { type: 'string',   string: 'Campaign' },
  branchId:           { type: 'string',   string: 'Branch' },
  productVariantId:   { type: 'string',   string: 'Variant' },
}

// ─────────────────────────────────────────────────────────────────────────
// Taxes / Tax Groups
// ─────────────────────────────────────────────────────────────────────────
const taxFields: ViewFieldMap = {
  code:            { type: 'string',   string: 'Code' },
  name:            { type: 'string',   string: 'Name' },
  typeUse:         { type: 'enum',     string: 'Use' },
  computation:     { type: 'enum',     string: 'Computation' },
  amount:          { type: 'decimal',  string: 'Amount %' },
  countryCode:     { type: 'string',   string: 'Country' },
  taxAccountId:    { type: 'many2one', string: 'Tax account',    reference: 'acc_accounts' },
  refundAccountId: { type: 'many2one', string: 'Refund account', reference: 'acc_accounts' },
  includeInBase:   { type: 'boolean',  string: 'Incl. in base' },
  affectBase:      { type: 'boolean',  string: 'Affect base' },
  sequence:        { type: 'integer',  string: 'Seq' },
  isActive:        { type: 'boolean',  string: 'Active' },
  formula:         { type: 'string',   string: 'Formula' },
  description:     { type: 'text',     string: 'Description' },
}

const taxGroupFields: ViewFieldMap = {
  code:        { type: 'string',  string: 'Code' },
  name:        { type: 'string',  string: 'Name' },
  countryCode: { type: 'string',  string: 'Country' },
  taxIds:      { type: 'json',    string: 'Tax IDs' },
  sequence:    { type: 'integer', string: 'Seq' },
  isActive:    { type: 'boolean', string: 'Active' },
  description: { type: 'text',    string: 'Description' },
}

// ─────────────────────────────────────────────────────────────────────────
// Fiscal year / Periods
// ─────────────────────────────────────────────────────────────────────────
const fiscalYearFields: ViewFieldMap = {
  code:         { type: 'string',   string: 'Code' },
  name:         { type: 'string',   string: 'Name' },
  startDate:    { type: 'date',     string: 'Start' },
  endDate:      { type: 'date',     string: 'End' },
  state:        { type: 'enum',     string: 'State' },
  softClosedAt: { type: 'datetime', string: 'Soft-closed at', readonly: true },
  closedAt:     { type: 'datetime', string: 'Closed at',     readonly: true },
}

const accountingPeriodFields: ViewFieldMap = {
  code:          { type: 'string',   string: 'Code' },
  name:          { type: 'string',   string: 'Name' },
  fiscalYearId:  { type: 'many2one', string: 'Fiscal year', reference: 'acc_fiscal_years' },
  startDate:     { type: 'date',     string: 'Start' },
  endDate:       { type: 'date',     string: 'End' },
  state:         { type: 'enum',     string: 'State' },
  sequence:      { type: 'integer',  string: 'Seq' },
}

// ─────────────────────────────────────────────────────────────────────────
// Bank statements / Reconciliation
// ─────────────────────────────────────────────────────────────────────────
const bankStatementFields: ViewFieldMap = {
  name:             { type: 'string',   string: 'Name' },
  journalId:        { type: 'many2one', string: 'Journal', reference: 'acc_journals' },
  periodFrom:       { type: 'date',     string: 'From' },
  periodTo:         { type: 'date',     string: 'To' },
  state:            { type: 'enum',     string: 'State' },
  openingBalance:   { type: 'decimal',  string: 'Opening' },
  closingBalance:   { type: 'decimal',  string: 'Closing' },
  computedBalance:  { type: 'decimal',  string: 'Computed', readonly: true },
  difference:       { type: 'decimal',  string: 'Diff',     readonly: true },
  currencyCode:     { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  importedFile:     { type: 'string',   string: 'Imported file' },
}

const bankStatementLineFields: ViewFieldMap = {
  statementId:         { type: 'many2one', string: 'Statement', reference: 'acc_bank_statements' },
  txnDate:             { type: 'date',     string: 'Date' },
  valueDate:           { type: 'date',     string: 'Value date' },
  description:         { type: 'string',   string: 'Description' },
  counterpartyName:    { type: 'string',   string: 'Counterparty' },
  counterpartyAccount: { type: 'string',   string: 'Cpty account' },
  reference:           { type: 'string',   string: 'Reference' },
  amount:              { type: 'decimal',  string: 'Amount' },
  currencyCode:        { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  state:               { type: 'enum',     string: 'Status' },
  aiSuggestedAccountId:{ type: 'many2one', string: 'AI account',  reference: 'acc_accounts', readonly: true },
  aiSuggestedPartnerId:{ type: 'many2one', string: 'AI partner',  reference: 'contacts', readonly: true },
  aiConfidence:        { type: 'decimal',  string: 'AI conf', readonly: true },
  aiNotes:             { type: 'text',     string: 'AI notes' },
}

const reconciliationFields: ViewFieldMap = {
  name:           { type: 'string',  string: 'Reconciliation #' },
  accountId:      { type: 'string',  string: 'Account' },
  partnerId:      { type: 'string',  string: 'Partner' },
  currencyCode:   { type: 'string',  string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  matchedAmount:  { type: 'decimal', string: 'Amount' },
  matchedAt:      { type: 'datetime',string: 'Matched at' },
  isFull:         { type: 'boolean', string: 'Full match' },
  notes:          { type: 'text',    string: 'Notes' },
}

// ─────────────────────────────────────────────────────────────────────────
// Analytic / Currency / Payment terms / Fiscal position
// ─────────────────────────────────────────────────────────────────────────
const analyticAccountFields: ViewFieldMap = {
  code:          { type: 'string',   string: 'Code' },
  name:          { type: 'string',   string: 'Name' },
  dimensionKind: { type: 'enum',     string: 'Kind' },
  parentId:      { type: 'many2one', string: 'Parent', reference: 'acc_analytic_accounts' },
  partnerId:     { type: 'many2one', string: 'Partner', reference: 'contacts' },
  projectId:     { type: 'string',   string: 'Project' },
  plan:          { type: 'string',   string: 'Plan' },
  currencyCode:  { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  isActive:      { type: 'boolean',  string: 'Active' },
  description:   { type: 'text',     string: 'Description' },
}

const currencyRateFields: ViewFieldMap = {
  baseCurrency:  { type: 'string',  string: 'Base' },
  quoteCurrency: { type: 'string',  string: 'Quote' },
  rate:          { type: 'decimal', string: 'Rate' },
  rateDate:      { type: 'date',    string: 'Date' },
  source:        { type: 'string',  string: 'Source' },
}

const paymentTermFields: ViewFieldMap = {
  code:                 { type: 'string',   string: 'Code' },
  name:                 { type: 'string',   string: 'Name' },
  schedule:             { type: 'json',     string: 'Schedule (JSON)' },
  earlyDiscountPercent: { type: 'decimal',  string: 'Early disc %' },
  earlyDiscountDays:    { type: 'integer',  string: 'Early disc days' },
  isDefaultSales:       { type: 'boolean',  string: 'Default sales' },
  isDefaultPurchase:    { type: 'boolean',  string: 'Default purchase' },
  sequence:             { type: 'integer',  string: 'Seq' },
  isActive:             { type: 'boolean',  string: 'Active' },
  description:          { type: 'text',     string: 'Description' },
}

const fiscalPositionFields: ViewFieldMap = {
  code:                     { type: 'string',  string: 'Code' },
  name:                     { type: 'string',  string: 'Name' },
  taxMap:                   { type: 'json',    string: 'Tax map' },
  accountMap:               { type: 'json',    string: 'Account map' },
  matchCountryCodes:        { type: 'json',    string: 'Country codes' },
  matchPartnerVatRequired:  { type: 'boolean', string: 'Requires VAT' },
  matchForeignOnly:         { type: 'boolean', string: 'Foreign only' },
  priority:                 { type: 'integer', string: 'Priority' },
  isActive:                 { type: 'boolean', string: 'Active' },
  description:              { type: 'text',    string: 'Description' },
}

// ─────────────────────────────────────────────────────────────────────────
// Invoices / Invoice Lines / Schedule / Payments / Allocations
// ─────────────────────────────────────────────────────────────────────────
const invoiceFields: ViewFieldMap = {
  name:             { type: 'string',   string: 'Number' },
  reference:        { type: 'string',   string: 'Reference' },
  documentType:     { type: 'enum',     string: 'Type' },
  partnerId:        { type: 'many2one', string: 'Partner',     reference: 'contacts' },
  invoiceDate:      { type: 'date',     string: 'Invoice date' },
  dueDate:          { type: 'date',     string: 'Due date' },
  state:            { type: 'enum',     string: 'Status' },
  currencyCode:     { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  untaxedAmount:    { type: 'decimal',  string: 'Untaxed' },
  taxAmount:        { type: 'decimal',  string: 'Tax' },
  totalAmount:      { type: 'decimal',  string: 'Total' },
  paidAmount:       { type: 'decimal',  string: 'Paid', readonly: true },
  dueAmount:        { type: 'decimal',  string: 'Due',  readonly: true },
  discountAmount:   { type: 'decimal',  string: 'Discount' },
  paymentTermId:    { type: 'many2one', string: 'Payment term', reference: 'acc_payment_terms' },
  fiscalPositionId: { type: 'many2one', string: 'Fiscal position', reference: 'acc_fiscal_positions' },
  journalEntryId:   { type: 'string',   string: 'Journal entry', readonly: true },
  einvoiceStatus:   { type: 'enum',     string: 'E-invoice', readonly: true },
  einvoiceUuid:     { type: 'string',   string: 'E-invoice UUID', readonly: true },
  withholdingAmount:{ type: 'decimal',  string: 'Withholding' },
  withholdingRate:  { type: 'decimal',  string: 'WHT %' },
  salespersonId:    { type: 'string',   string: 'Salesperson' },
  customerNote:     { type: 'text',     string: 'Customer note' },
  internalNote:     { type: 'text',     string: 'Internal note' },
  tags:             { type: 'tags',     string: 'Tags' },
  aiAnomalyScore:   { type: 'decimal',  string: 'AI anomaly', readonly: true },
}

const invoiceLineFields: ViewFieldMap = {
  invoiceId:         { type: 'many2one', string: 'Invoice', reference: 'acc_invoices' },
  sequence:          { type: 'integer',  string: 'Seq' },
  lineType:          { type: 'enum',     string: 'Type' },
  variantId:         { type: 'string',   string: 'Variant' },
  description:       { type: 'text',     string: 'Description' },
  accountId:         { type: 'many2one', string: 'Account', reference: 'acc_accounts' },
  qty:               { type: 'decimal',  string: 'Qty' },
  uomCode:           { type: 'string',   string: 'UoM' },
  unitPrice:         { type: 'decimal',  string: 'Unit price' },
  discountPercent:   { type: 'decimal',  string: 'Disc %' },
  discountAmount:    { type: 'decimal',  string: 'Disc amt' },
  taxAmount:         { type: 'decimal',  string: 'Tax' },
  untaxedAmount:     { type: 'decimal',  string: 'Untaxed' },
  totalAmount:       { type: 'decimal',  string: 'Total' },
  unitCost:          { type: 'decimal',  string: 'Cost' },
  marginAmount:      { type: 'decimal',  string: 'Margin' },
  marginPercent:     { type: 'decimal',  string: 'Margin %' },
  analyticAccountId: { type: 'many2one', string: 'Analytic', reference: 'acc_analytic_accounts' },
}

const paymentScheduleLineFields: ViewFieldMap = {
  invoiceId:              { type: 'many2one', string: 'Invoice', reference: 'acc_invoices' },
  sequence:               { type: 'integer',  string: 'Seq' },
  description:            { type: 'string',   string: 'Description' },
  dueDate:                { type: 'date',     string: 'Due date' },
  amount:                 { type: 'decimal',  string: 'Amount' },
  paidAmount:             { type: 'decimal',  string: 'Paid' },
  currencyCode:           { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  state:                  { type: 'enum',     string: 'State' },
  cashDiscountAmount:     { type: 'decimal',  string: 'Cash disc' },
  cashDiscountValidUntil: { type: 'date',     string: 'Disc valid until' },
  followupLevel:          { type: 'integer',  string: 'Follow-up lvl' },
  followupNextAt:         { type: 'datetime', string: 'Next follow-up' },
}

const paymentFields: ViewFieldMap = {
  name:              { type: 'string',   string: 'Number' },
  reference:         { type: 'string',   string: 'Reference' },
  direction:         { type: 'enum',     string: 'Direction' },
  partnerType:       { type: 'enum',     string: 'Partner type' },
  partnerId:         { type: 'many2one', string: 'Partner', reference: 'contacts' },
  amount:            { type: 'decimal',  string: 'Amount' },
  currencyCode:      { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  allocatedAmount:   { type: 'decimal',  string: 'Allocated',  readonly: true },
  unappliedAmount:   { type: 'decimal',  string: 'Unapplied',  readonly: true },
  method:            { type: 'enum',     string: 'Method' },
  journalId:         { type: 'many2one', string: 'Journal',    reference: 'acc_journals' },
  paymentDate:       { type: 'date',     string: 'Date' },
  state:             { type: 'enum',     string: 'Status' },
  chequeNumber:      { type: 'string',   string: 'Cheque #' },
  processorCode:     { type: 'string',   string: 'Processor' },
  processorTxnId:    { type: 'string',   string: 'Txn ID' },
  processorFee:      { type: 'decimal',  string: 'Fee' },
  withholdingAmount: { type: 'decimal',  string: 'Withholding' },
  customerNote:      { type: 'text',     string: 'Customer note' },
  internalNote:      { type: 'text',     string: 'Internal note' },
  aiAnomalyScore:    { type: 'decimal',  string: 'AI anomaly', readonly: true },
}

const paymentAllocationFields: ViewFieldMap = {
  paymentId:        { type: 'many2one', string: 'Payment', reference: 'acc_payments' },
  invoiceId:        { type: 'many2one', string: 'Invoice', reference: 'acc_invoices' },
  scheduleLineId:   { type: 'many2one', string: 'Schedule line', reference: 'acc_payment_schedule_lines' },
  sequence:         { type: 'integer',  string: 'Seq' },
  amount:           { type: 'decimal',  string: 'Amount' },
  currencyCode:     { type: 'string',   string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  fxGainLoss:       { type: 'decimal',  string: 'FX gain/loss' },
  cashDiscountAmount:{ type: 'decimal', string: 'Cash disc' },
  allocatedAt:      { type: 'datetime', string: 'Allocated at' },
  notes:            { type: 'text',     string: 'Notes' },
}

const followupActionFields: ViewFieldMap = {
  code:               { type: 'string',  string: 'Code' },
  name:               { type: 'string',  string: 'Name' },
  ladderCode:         { type: 'string',  string: 'Ladder' },
  level:              { type: 'integer', string: 'Level' },
  daysAfterDue:       { type: 'integer', string: 'Days after due' },
  minOverdueAmount:   { type: 'decimal', string: 'Min overdue' },
  currencyCode:       { type: 'string',  string: 'Currency' },
  currencyId:   { type: 'many2one', string: 'Currency', reference: 'currencies' },

  sendEmail:          { type: 'boolean', string: 'Email' },
  sendSms:            { type: 'boolean', string: 'SMS' },
  createActivity:     { type: 'boolean', string: 'Create activity' },
  applyLateFee:       { type: 'boolean', string: 'Late fee' },
  lateFeePercent:     { type: 'decimal', string: 'Fee %' },
  lateFeeFixedAmount: { type: 'decimal', string: 'Fee fixed' },
  blockNewSales:      { type: 'boolean', string: 'Block sales' },
  escalateToCollections:{ type: 'boolean', string: 'Escalate' },
  attachStatement:    { type: 'boolean', string: 'Attach stmt' },
  isActive:           { type: 'boolean', string: 'Active' },
  description:        { type: 'text',    string: 'Description' },
}

// ─────────────────────────────────────────────────────────────────────────
// Compose all
// ─────────────────────────────────────────────────────────────────────────
export const allViews = [
  ...auto('acctype', 'AccountType', accountTypeFields, { orderBy: ['sequence', 'code'] }),
  ...auto('account', 'Account', accountFields, {
    orderBy: ['code'],
    filters: [
      { id: 'active',    name: 'Active',     domain: [['isActive', '=', true]] },
      { id: 'inactive',  name: 'Archived',   domain: [['isActive', '=', false]] },
      { id: 'recon',     name: 'Reconcilable', domain: [['reconcile', '=', true]] },
      { id: 'group',     name: 'Group accounts', domain: [['isGroup', '=', true]] },
    ],
    smartButtons: [
      { label: 'Journal items',    icon: 'list',     model: 'acc_journal_lines',  domain: [['accountId', '=', '{id}']] },
      { label: 'Sub-accounts',     icon: 'list-tree',model: 'acc_accounts',       domain: [['parentId', '=', '{id}']] },
    ],
    formLayout: {
      header: [{ columns: 3, fields: ['code', 'name', 'accountTypeId'] }],
      tabs: [
        { name: 'Setup',   groups: [
          { string: 'Hierarchy', columns: 2, fields: ['parentId', 'isGroup', 'sequence', 'isActive'] },
          { string: 'Currency / flags', columns: 2, fields: ['currencyCode', 'reconcile', 'deprecated'] },
        ]},
        { name: 'Balance', groups: [{ columns: 3, fields: ['realtimeBalance', 'debitTotal', 'creditTotal'] }] },
        { name: 'Notes',   groups: [{ columns: 1, fields: ['description', 'tags'] }] },
      ],
    },
  }),
  ...auto('accpurpose', 'AccountPurpose', accountPurposeFields, { orderBy: ['priority', 'code'] }),
  ...auto('journal', 'Journal', journalFields, { orderBy: ['sequence', 'code'] }),
  ...auto('journalentry', 'JournalEntry', journalEntryFields, {
    orderBy: ['-entryDate', '-createdAt'],
    filters: [
      { id: 'draft',     name: 'Draft',         domain: [['state', '=', 'draft']] },
      { id: 'posted',    name: 'Posted',        domain: [['state', '=', 'posted']] },
      { id: 'reversed',  name: 'Reversed',      domain: [['state', '=', 'reversed']] },
      { id: 'cancelled', name: 'Cancelled',     domain: [['state', '=', 'cancelled']] },
      { id: 'today',     name: 'Today',         domain: [['entryDate', '=', '__today__']] },
      { id: 'thisper',   name: 'This period',   domain: [['periodId', '=', '__current_period__']] },
      { id: 'anomaly',   name: 'AI anomalies',  domain: [['aiAnomalyScore', '>=', 0.7]] },
      { id: 'auto',      name: 'Auto-generated',domain: [['sourceModel', '!=', null]] },
      { id: 'manual',    name: 'Manual',        domain: [['sourceModel', '=', null]] },
    ],
    smartButtons: [
      { label: 'Journal items', icon: 'list',       model: 'acc_journal_lines', domain: [['entryId', '=', '{id}']] },
      { label: 'Reverses',      icon: 'rotate-ccw', model: 'acc_journal_entries', domain: [['reversedById', '=', '{id}']] },
    ],
    actions: ['acc_je_post', 'acc_je_reverse', 'acc_je_cancel', 'acc_je_reset'],
    listActions: ['acc_je_post', 'acc_je_reverse', 'acc_je_cancel'],
    kanban: { groupBy: 'state', cardFields: ['name', 'journalId', 'entryDate', 'totalDebit', 'aiAnomalyScore'] },
    formLayout: {
      header: [{ columns: 3, fields: ['name', 'journalId', 'entryDate', 'state'] }],
      tabs: [
        { name: 'Header',    groups: [{ columns: 2, fields: ['reference', 'periodId', 'totalDebit', 'totalCredit', 'currencyCode'] }] },
        { name: 'Narration', groups: [{ columns: 1, fields: ['narration'] }] },
        { name: 'AI',        groups: [{ columns: 2, fields: ['aiAnomalyScore', 'aiNotes'] }] },
        { name: 'Source',    groups: [{ columns: 2, fields: ['sourceModel', 'postedAt'] }] },
      ],
    },
  }),
  ...auto('journalline', 'JournalLine', journalLineFields, {
    orderBy: ['-entryDate'],
    filters: [
      { id: 'reconciled',   name: 'Reconciled',   domain: [['reconciledAt', '!=', null]] },
      { id: 'unreconciled', name: 'Unreconciled', domain: [['reconciledAt', '=', null]] },
    ],
  }),
  ...auto('tax', 'Tax', taxFields, { orderBy: ['sequence', 'code'] }),
  ...auto('taxgroup', 'TaxGroup', taxGroupFields, { orderBy: ['sequence', 'code'] }),
  ...auto('fiscalyear', 'FiscalYear', fiscalYearFields, { orderBy: ['-startDate'] }),
  ...auto('accperiod', 'AccountingPeriod', accountingPeriodFields, { orderBy: ['-startDate'] }),
  ...auto('bankstatement', 'BankStatement', bankStatementFields, {
    orderBy: ['-periodTo'],
    filters: [
      { id: 'draft',      name: 'Draft',      domain: [['state', '=', 'draft']] },
      { id: 'reconciled', name: 'Reconciled', domain: [['state', '=', 'reconciled']] },
    ],
    smartButtons: [
      { label: 'Lines', icon: 'list', model: 'acc_bank_statement_lines', domain: [['statementId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['name', 'journalId', 'periodTo', 'closingBalance', 'difference'] },
  }),
  ...auto('bankstatementline', 'BankStatementLine', bankStatementLineFields, {
    orderBy: ['-txnDate'],
    filters: [
      { id: 'pending', name: 'Pending', domain: [['state', '=', 'pending']] },
      { id: 'matched', name: 'Matched', domain: [['state', '=', 'matched']] },
      { id: 'aigood',  name: 'AI confident', domain: [['aiConfidence', '>=', 0.8]] },
    ],
  }),
  ...auto('reconciliation', 'Reconciliation', reconciliationFields, { orderBy: ['-matchedAt'] }),
  ...auto('analytic', 'AnalyticAccount', analyticAccountFields, { orderBy: ['code'] }),
  ...auto('currencyrate', 'CurrencyRate', currencyRateFields, { orderBy: ['-rateDate'] }),
  ...auto('paymentterm', 'PaymentTerm', paymentTermFields, { orderBy: ['sequence', 'code'] }),
  ...auto('fiscalposition', 'FiscalPosition', fiscalPositionFields, { orderBy: ['priority', 'code'] }),
  ...auto('accinvoice', 'Invoice', invoiceFields, {
    orderBy: ['-invoiceDate'],
    filters: [
      { id: 'draft',     name: 'Draft',     domain: [['state', '=', 'draft']] },
      { id: 'unpaid',    name: 'Unpaid',    domain: [['state', 'in', ['open', 'partial']]] },
      { id: 'overdue',   name: 'Overdue',   domain: [['state', '=', 'overdue']] },
      { id: 'paid',      name: 'Paid',      domain: [['state', '=', 'paid']] },
      { id: 'sales',     name: 'Customer invoices', domain: [['documentType', '=', 'sales_invoice']] },
      { id: 'vendor',    name: 'Vendor bills',     domain: [['documentType', '=', 'vendor_bill']] },
      { id: 'credit',    name: 'Credit notes',     domain: [['documentType', 'in', ['credit_note', 'vendor_credit']]] },
      { id: 'einvoice',  name: 'E-invoiced',       domain: [['einvoiceStatus', '=', 'cleared']] },
    ],
    smartButtons: [
      { label: 'Lines',       icon: 'list',     model: 'acc_invoice_lines',           domain: [['invoiceId', '=', '{id}']] },
      { label: 'Schedule',    icon: 'calendar', model: 'acc_payment_schedule_lines',  domain: [['invoiceId', '=', '{id}']] },
      { label: 'Allocations', icon: 'arrow-left-right', model: 'acc_payment_allocations', domain: [['invoiceId', '=', '{id}']] },
    ],
    actions: ['acc_inv_submit', 'acc_inv_approve', 'acc_inv_post', 'acc_inv_send', 'acc_inv_paid', 'acc_inv_cancel', 'acc_inv_reverse', 'acc_inv_reset'],
    listActions: ['acc_inv_post', 'acc_inv_send', 'acc_inv_paid', 'acc_inv_cancel'],
    kanban: { groupBy: 'state', cardFields: ['name', 'partnerId', 'totalAmount', 'dueAmount', 'dueDate'], subtitle: 'partnerId' },
    formLayout: {
      header: [{ columns: 4, fields: ['name', 'documentType', 'partnerId', 'state'] }],
      tabs: [
        { name: 'Header',  groups: [
          { columns: 2, fields: ['reference', 'invoiceDate', 'dueDate', 'currencyCode'] },
          { columns: 2, fields: ['paymentTermId', 'fiscalPositionId', 'salespersonId'] },
        ]},
        { name: 'Totals',  groups: [{ columns: 4, fields: ['untaxedAmount', 'taxAmount', 'discountAmount', 'totalAmount', 'paidAmount', 'dueAmount'] }] },
        { name: 'E-invoice', groups: [{ columns: 2, fields: ['einvoiceStatus', 'einvoiceUuid', 'withholdingAmount', 'withholdingRate'] }] },
        { name: 'AI',      groups: [{ columns: 2, fields: ['aiAnomalyScore'] }] },
        { name: 'Notes',   groups: [{ columns: 1, fields: ['customerNote', 'internalNote', 'tags'] }] },
      ],
    },
  }),
  ...auto('accinvoiceline', 'InvoiceLine', invoiceLineFields, { orderBy: ['sequence'] }),
  ...auto('paymentschedule', 'PaymentScheduleLine', paymentScheduleLineFields, {
    orderBy: ['dueDate'],
    filters: [
      { id: 'pending', name: 'Pending', domain: [['state', '=', 'pending']] },
      { id: 'overdue', name: 'Overdue', domain: [['state', '=', 'overdue']] },
      { id: 'paid',    name: 'Paid',    domain: [['state', '=', 'paid']] },
    ],
  }),
  ...auto('accpayment', 'Payment', paymentFields, {
    orderBy: ['-paymentDate'],
    filters: [
      { id: 'draft',      name: 'Draft',     domain: [['state', '=', 'draft']] },
      { id: 'posted',     name: 'Posted',    domain: [['state', '=', 'posted']] },
      { id: 'reconciled', name: 'Reconciled',domain: [['state', '=', 'reconciled']] },
      { id: 'inbound',    name: 'Received',  domain: [['direction', '=', 'inbound']] },
      { id: 'outbound',   name: 'Sent',      domain: [['direction', '=', 'outbound']] },
    ],
    smartButtons: [
      { label: 'Allocations', icon: 'arrow-left-right', model: 'acc_payment_allocations', domain: [['paymentId', '=', '{id}']] },
    ],
    actions: ['acc_pay_submit', 'acc_pay_approve', 'acc_pay_post', 'acc_pay_reconcile', 'acc_pay_reject', 'acc_pay_cancel'],
    listActions: ['acc_pay_post', 'acc_pay_reconcile', 'acc_pay_cancel'],
    kanban: { groupBy: 'state', cardFields: ['name', 'partnerId', 'amount', 'method', 'paymentDate'], subtitle: 'partnerId' },
    formLayout: {
      header: [{ columns: 4, fields: ['name', 'direction', 'partnerId', 'state'] }],
      tabs: [
        { name: 'Payment', groups: [{ columns: 2, fields: ['amount', 'currencyCode', 'method', 'paymentDate', 'journalId', 'reference'] }] },
        { name: 'Status',  groups: [{ columns: 2, fields: ['allocatedAmount', 'unappliedAmount', 'withholdingAmount'] }] },
        { name: 'Processor',groups: [{ columns: 2, fields: ['processorCode', 'processorTxnId', 'processorFee'] }] },
        { name: 'Notes',   groups: [{ columns: 1, fields: ['customerNote', 'internalNote'] }] },
      ],
    },
  }),
  ...auto('paymentalloc', 'PaymentAllocation', paymentAllocationFields, { orderBy: ['allocatedAt'] }),
  ...auto('followup', 'FollowupAction', followupActionFields, { orderBy: ['ladderCode', 'level'] }),
  ...auto('bankaccount', 'BankAccount', {
    name:           { type: 'string',   string: 'Name' },
    accountNumber:  { type: 'string',   string: 'Account #' },
    iban:           { type: 'string',   string: 'IBAN' },
    swift:          { type: 'string',   string: 'SWIFT' },
    bankName:       { type: 'string',   string: 'Bank' },
    accountType:    { type: 'enum',     string: 'Type' },
    currencyId:     { type: 'many2one', string: 'Currency', reference: 'currencies' },
    journalId:      { type: 'many2one', string: 'Journal',  reference: 'acc_journals' },
    glAccountId:    { type: 'many2one', string: 'GL account', reference: 'acc_accounts' },
    companyId:      { type: 'many2one', string: 'Company',  reference: 'companies' },
    currentBalance: { type: 'decimal',  string: 'Balance',  readonly: true },
    isPrimary:      { type: 'boolean',  string: 'Primary' },
    isActive:       { type: 'boolean',  string: 'Active' },
  }, {
    orderBy: ['sequence', 'name'],
    filters: [
      { id: 'active',  name: 'Active',  domain: [['isActive', '=', true]] },
      { id: 'primary', name: 'Primary', domain: [['isPrimary', '=', true]] },
    ],
    kanban: { groupBy: 'accountType', cardFields: ['name', 'bankName', 'currentBalance', 'currencyId', 'isPrimary'], subtitle: 'bankName' },
  }),

  // ── Financial reports ─────────────────────────────────────────────
  ...reportViews,
]
