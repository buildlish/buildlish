/**
 * FX revaluation module views — period-end multi-currency revaluation.
 * Same view-builder shape as other Buildlish modules.
 */

type ViewFieldMap = Record<string, any>
type FormLayout = { header?: any[]; tabs?: Array<{ name: string; groups: any[] }> }
type SmartButton = { label: string; icon?: string; model: string; domain: any[] }
type KanbanOpts = { groupBy: string; cardFields?: string[]; colorField?: string; header?: string; subtitle?: string }

const buildHeader = (smartButtons?: SmartButton[], actions?: string[]) => {
  if (!smartButtons && !actions) return undefined
  const h: any = {}
  if (smartButtons) h.smartButtons = smartButtons
  if (actions) h.actions = actions
  return h
}

const auto = (
  id: string, model: string, cols: ViewFieldMap,
  opts?: { orderBy?: string[]; filters?: any[]; formLayout?: FormLayout; smartButtons?: SmartButton[]; kanban?: KanbanOpts; actions?: string[] },
) => {
  const out: any[] = [
    {
      id: `${id}.list`, name: id, model, type: 'list', module: '@accounting-fx', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: '@accounting-fx', is_default: true,
      definition: {
        id: `${id}.form`, name: id, type: 'form', model, edit: true,
        ...(buildHeader(opts?.smartButtons, opts?.actions) ? { header: buildHeader(opts?.smartButtons, opts?.actions) } : {}),
        fields: cols,
        layout: opts?.formLayout || { tabs: [{ name: 'fx.tab.details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] },
      },
    },
  ]
  if (opts?.kanban) {
    const k = opts.kanban
    const cardFields = k.cardFields ?? Object.keys(cols).slice(0, 5)
    const kanbanCols: ViewFieldMap = {}
    for (const f of cardFields) if (cols[f]) kanbanCols[f] = cols[f]
    out.push({
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: '@accounting-fx', is_default: false,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 30, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

// ─── RevaluationRun ────────────────────────────────────────────────
const runFields: ViewFieldMap = {
  code:                     { type: 'string',   string: 'fx.field.code' },
  name:                     { type: 'string',   string: 'fx.field.name' },
  periodId:                 { type: 'many2one', string: 'fx.field.period',         reference: 'acc_accounting_periods' },
  asOfDate:                 { type: 'date',     string: 'fx.field.as_of_date' },
  companyId:                { type: 'many2one', string: 'fx.field.company',        reference: 'companies' },
  revaluationKind:          { type: 'enum',     string: 'fx.field.revaluation_kind' },
  rateSource:               { type: 'enum',     string: 'fx.field.rate_source' },
  scopeKind:                { type: 'enum',     string: 'fx.field.scope_kind' },
  scopeAccountIds:          { type: 'json',     string: 'fx.field.scope_accounts' },
  scopeCurrencyCodes:       { type: 'json',     string: 'fx.field.scope_currencies' },
  scopePartnerIds:          { type: 'json',     string: 'fx.field.scope_partners' },
  state:                    { type: 'enum',     string: 'fx.field.state' },
  startedAt:                { type: 'datetime', string: 'fx.field.started_at',     readonly: true },
  completedAt:              { type: 'datetime', string: 'fx.field.completed_at',   readonly: true },
  postedAt:                 { type: 'datetime', string: 'fx.field.posted_at',      readonly: true },
  postedByUserId:           { type: 'many2one', string: 'fx.field.posted_by',      reference: 'users' },
  gainLossAccountId:        { type: 'many2one', string: 'fx.field.gain_loss_account',        reference: 'acc_accounts' },
  unrealizedGainAccountId:  { type: 'many2one', string: 'fx.field.unrealized_gain_account',  reference: 'acc_accounts' },
  unrealizedLossAccountId:  { type: 'many2one', string: 'fx.field.unrealized_loss_account',  reference: 'acc_accounts' },
  journalEntryId:           { type: 'many2one', string: 'fx.field.journal_entry',  reference: 'acc_journal_entries' },
  journalId:                { type: 'many2one', string: 'fx.field.journal',        reference: 'acc_journals' },
  linesEvaluated:           { type: 'integer',  string: 'fx.field.lines_evaluated', readonly: true },
  accountsTouched:          { type: 'integer',  string: 'fx.field.accounts_touched', readonly: true },
  totalUnrealizedGain:      { type: 'decimal',  string: 'fx.field.total_gain',     readonly: true },
  totalUnrealizedLoss:      { type: 'decimal',  string: 'fx.field.total_loss',     readonly: true },
  netImpact:                { type: 'decimal',  string: 'fx.field.net_impact',     readonly: true },
  companyCurrencyCode:      { type: 'string',   string: 'fx.field.company_currency' },
  reversesRunId:            { type: 'many2one', string: 'fx.field.reverses_run',   reference: 'acc_revaluation_runs' },
  notes:                    { type: 'text',     string: 'fx.field.notes' },
}

// ─── RevaluationLine ───────────────────────────────────────────────
const lineFields: ViewFieldMap = {
  runId:                { type: 'many2one', string: 'fx.field.run',          reference: 'acc_revaluation_runs' },
  accountId:            { type: 'many2one', string: 'fx.field.account',      reference: 'acc_accounts' },
  accountCode:          { type: 'string',   string: 'fx.field.account_code' },
  partnerId:            { type: 'many2one', string: 'fx.field.partner',      reference: 'contacts' },
  foreignCurrencyCode:  { type: 'string',   string: 'fx.field.foreign_currency' },
  foreignBalance:       { type: 'decimal',  string: 'fx.field.foreign_balance' },
  oldRate:              { type: 'decimal',  string: 'fx.field.old_rate' },
  newRate:              { type: 'decimal',  string: 'fx.field.new_rate' },
  rateAsOfDate:         { type: 'date',     string: 'fx.field.rate_as_of_date' },
  companyCurrencyCode:  { type: 'string',   string: 'fx.field.company_currency' },
  oldBookValue:         { type: 'decimal',  string: 'fx.field.old_book_value' },
  newBookValue:         { type: 'decimal',  string: 'fx.field.new_book_value' },
  revaluationAmount:    { type: 'decimal',  string: 'fx.field.reval_amount' },
  direction:            { type: 'enum',     string: 'fx.field.direction' },
  journalEntryId:       { type: 'many2one', string: 'fx.field.journal_entry', reference: 'acc_journal_entries' },
  journalLineIds:       { type: 'json',     string: 'fx.field.journal_lines' },
  isPosted:             { type: 'boolean',  string: 'fx.field.is_posted' },
  notes:                { type: 'string',   string: 'fx.field.notes' },
}

// ─── View assembly ─────────────────────────────────────────────────
const runViews = auto('revaluationrun', 'RevaluationRun', runFields, {
  orderBy: ['-asOfDate', '-code'],
  filters: [
    { name: 'fx.filter.draft',     domain: [['state', '=', 'draft']] },
    { name: 'fx.filter.computed',  domain: [['state', '=', 'computed']] },
    { name: 'fx.filter.posted',    domain: [['state', '=', 'posted']] },
    { name: 'fx.filter.reversed',  domain: [['state', '=', 'reversed']] },
  ],
  formLayout: {
    tabs: [
      { name: 'fx.tab.identity', groups: [{ columns: 2, fields: ['code','name','periodId','asOfDate','companyId','companyCurrencyCode','state'] }] },
      { name: 'fx.tab.scope',    groups: [{ columns: 2, fields: ['revaluationKind','rateSource','scopeKind','scopeAccountIds','scopeCurrencyCodes','scopePartnerIds'] }] },
      { name: 'fx.tab.posting',  groups: [{ columns: 2, fields: ['gainLossAccountId','unrealizedGainAccountId','unrealizedLossAccountId','journalId','journalEntryId'] }] },
      { name: 'fx.tab.results',  groups: [{ columns: 2, fields: ['linesEvaluated','accountsTouched','totalUnrealizedGain','totalUnrealizedLoss','netImpact','startedAt','completedAt','postedAt','postedByUserId','reversesRunId'] }] },
      { name: 'fx.tab.notes',    groups: [{ columns: 1, fields: ['notes'] }] },
    ],
  },
  smartButtons: [
    { label: 'fx.smart.lines', icon: 'list', model: 'acc_revaluation_lines', domain: [['runId', '=', '$id']] },
  ],
  kanban: { groupBy: 'state', cardFields: ['code', 'asOfDate', 'revaluationKind', 'netImpact', 'state'] },
})

const lineViews = auto('revaluationline', 'RevaluationLine', lineFields, {
  orderBy: ['runId', 'accountCode'],
  filters: [
    { name: 'fx.filter.gain',     domain: [['direction', '=', 'gain']] },
    { name: 'fx.filter.loss',     domain: [['direction', '=', 'loss']] },
    { name: 'fx.filter.posted',   domain: [['isPosted', '=', true]] },
    { name: 'fx.filter.unposted', domain: [['isPosted', '=', false]] },
  ],
})

export const allAccountingFxViews = [
  ...runViews,
  ...lineViews,
]

export { allAccountingFxViews as allViews }
