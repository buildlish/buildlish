/**
 * Lease accounting module views — Lease, Schedule, Payment, Modification.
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
      id: `${id}.list`, name: id, model, type: 'list', module: '@accounting-lease', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: '@accounting-lease', is_default: true,
      definition: {
        id: `${id}.form`, name: id, type: 'form', model, edit: true,
        ...(buildHeader(opts?.smartButtons, opts?.actions) ? { header: buildHeader(opts?.smartButtons, opts?.actions) } : {}),
        fields: cols,
        layout: opts?.formLayout || { tabs: [{ name: 'lease.tab.details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] },
      },
    },
  ]
  if (opts?.kanban) {
    const k = opts.kanban
    const cardFields = k.cardFields ?? Object.keys(cols).slice(0, 5)
    const kanbanCols: ViewFieldMap = {}
    for (const f of cardFields) if (cols[f]) kanbanCols[f] = cols[f]
    out.push({
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: '@accounting-lease', is_default: false,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 30, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

// ─── Lease ─────────────────────────────────────────────────────────
const leaseFields: ViewFieldMap = {
  code:                         { type: 'string',   string: 'lease.field.code' },
  name:                         { type: 'string',   string: 'lease.field.name' },
  description:                  { type: 'text',     string: 'lease.field.description' },
  counterpartyId:               { type: 'many2one', string: 'lease.field.counterparty',    reference: 'contacts' },
  partyRole:                    { type: 'enum',     string: 'lease.field.party_role' },
  companyId:                    { type: 'many2one', string: 'lease.field.company',         reference: 'companies' },
  leaseKind:                    { type: 'enum',     string: 'lease.field.lease_kind' },
  classification:               { type: 'enum',     string: 'lease.field.classification' },
  commencementDate:             { type: 'date',     string: 'lease.field.commencement_date' },
  expiryDate:                   { type: 'date',     string: 'lease.field.expiry_date' },
  leaseTermMonths:              { type: 'integer',  string: 'lease.field.term_months' },
  hasRenewalOption:             { type: 'boolean',  string: 'lease.field.has_renewal' },
  renewalOptionExercised:       { type: 'boolean',  string: 'lease.field.renewal_exercised' },
  renewalProbabilityPct:        { type: 'decimal',  string: 'lease.field.renewal_probability' },
  paymentFrequency:             { type: 'enum',     string: 'lease.field.payment_frequency' },
  paymentInArrears:             { type: 'boolean',  string: 'lease.field.payment_in_arrears' },
  fixedPaymentAmount:           { type: 'decimal',  string: 'lease.field.fixed_payment' },
  paymentIncrementPct:          { type: 'decimal',  string: 'lease.field.payment_increment' },
  advancePaymentsMade:          { type: 'decimal',  string: 'lease.field.advance_payments' },
  initialDirectCosts:           { type: 'decimal',  string: 'lease.field.initial_direct_costs' },
  leaseIncentivesReceived:      { type: 'decimal',  string: 'lease.field.incentives_received' },
  restorationProvision:         { type: 'decimal',  string: 'lease.field.restoration_provision' },
  discountRatePct:              { type: 'decimal',  string: 'lease.field.discount_rate' },
  discountRateSource:           { type: 'enum',     string: 'lease.field.discount_rate_source' },
  currencyCode:                 { type: 'string',   string: 'lease.field.currency' },
  presentValueLeaseLiability:   { type: 'decimal',  string: 'lease.field.pv_liability' },
  rouAssetInitialValue:         { type: 'decimal',  string: 'lease.field.rou_initial' },
  leaseLiabilityCurrent:        { type: 'decimal',  string: 'lease.field.liability_current' },
  rouAssetCarryingValue:        { type: 'decimal',  string: 'lease.field.rou_carrying' },
  rouAssetId:                   { type: 'many2one', string: 'lease.field.rou_asset',        reference: 'acc_capital_assets' },
  rouAssetAccountId:            { type: 'many2one', string: 'lease.field.rou_account',      reference: 'acc_accounts' },
  leaseLiabilityAccountId:      { type: 'many2one', string: 'lease.field.liability_account', reference: 'acc_accounts' },
  interestExpenseAccountId:     { type: 'many2one', string: 'lease.field.interest_account',  reference: 'acc_accounts' },
  depreciationExpenseAccountId: { type: 'many2one', string: 'lease.field.depreciation_account', reference: 'acc_accounts' },
  journalId:                    { type: 'many2one', string: 'lease.field.journal',           reference: 'acc_journals' },
  state:                        { type: 'enum',     string: 'lease.field.state' },
  endedAt:                      { type: 'date',     string: 'lease.field.ended_at' },
  endReason:                    { type: 'string',   string: 'lease.field.end_reason' },
  departmentId:                 { type: 'many2one', string: 'lease.field.department',        reference: 'hr_departments' },
  branchId:                     { type: 'many2one', string: 'lease.field.branch',            reference: 'branches' },
  projectId:                    { type: 'many2one', string: 'lease.field.project',           reference: 'projects' },
  analyticAccountId:            { type: 'many2one', string: 'lease.field.analytic_account',  reference: 'acc_analytic_accounts' },
}

// ─── LeaseSchedule ─────────────────────────────────────────────────
const scheduleFields: ViewFieldMap = {
  leaseId:            { type: 'many2one', string: 'lease.field.lease',          reference: 'acc_leases' },
  modificationId:     { type: 'many2one', string: 'lease.field.modification',   reference: 'acc_lease_modifications' },
  sequence:           { type: 'integer',  string: 'lease.field.sequence' },
  periodId:           { type: 'many2one', string: 'lease.field.period',         reference: 'acc_accounting_periods' },
  scheduledDate:      { type: 'date',     string: 'lease.field.scheduled_date' },
  openingLiability:   { type: 'decimal',  string: 'lease.field.opening_liability' },
  interestExpense:    { type: 'decimal',  string: 'lease.field.interest_expense' },
  paymentAmount:      { type: 'decimal',  string: 'lease.field.payment_amount' },
  principalPayment:   { type: 'decimal',  string: 'lease.field.principal_payment' },
  closingLiability:   { type: 'decimal',  string: 'lease.field.closing_liability' },
  openingRouCarrying: { type: 'decimal',  string: 'lease.field.opening_rou' },
  rouDepreciation:    { type: 'decimal',  string: 'lease.field.rou_depreciation' },
  closingRouCarrying: { type: 'decimal',  string: 'lease.field.closing_rou' },
  currencyCode:       { type: 'string',   string: 'lease.field.currency' },
  state:              { type: 'enum',     string: 'lease.field.state' },
  postedAt:           { type: 'datetime', string: 'lease.field.posted_at' },
  journalEntryId:     { type: 'many2one', string: 'lease.field.journal_entry',  reference: 'acc_journal_entries' },
  notes:              { type: 'string',   string: 'lease.field.notes' },
}

// ─── LeasePayment ──────────────────────────────────────────────────
const paymentFields: ViewFieldMap = {
  leaseId:        { type: 'many2one', string: 'lease.field.lease',         reference: 'acc_leases' },
  scheduleId:     { type: 'many2one', string: 'lease.field.schedule',      reference: 'acc_lease_schedules' },
  sequence:       { type: 'integer',  string: 'lease.field.sequence' },
  paymentKind:    { type: 'enum',     string: 'lease.field.payment_kind' },
  dueDate:        { type: 'date',     string: 'lease.field.due_date' },
  paidDate:       { type: 'date',     string: 'lease.field.paid_date' },
  currencyCode:   { type: 'string',   string: 'lease.field.currency' },
  amount:         { type: 'decimal',  string: 'lease.field.amount' },
  fxRate:         { type: 'decimal',  string: 'lease.field.fx_rate' },
  amountCompany:  { type: 'decimal',  string: 'lease.field.amount_company' },
  state:          { type: 'enum',     string: 'lease.field.state' },
  paymentId:      { type: 'many2one', string: 'lease.field.payment',       reference: 'acc_payments' },
  invoiceId:      { type: 'many2one', string: 'lease.field.invoice',       reference: 'acc_invoices' },
  journalEntryId: { type: 'many2one', string: 'lease.field.journal_entry', reference: 'acc_journal_entries' },
  notes:          { type: 'string',   string: 'lease.field.notes' },
}

// ─── LeaseModification ─────────────────────────────────────────────
const modificationFields: ViewFieldMap = {
  leaseId:                    { type: 'many2one', string: 'lease.field.lease',          reference: 'acc_leases' },
  sequence:                   { type: 'integer',  string: 'lease.field.sequence' },
  modificationKind:           { type: 'enum',     string: 'lease.field.modification_kind' },
  treatment:                  { type: 'enum',     string: 'lease.field.treatment' },
  effectiveDate:              { type: 'date',     string: 'lease.field.effective_date' },
  newExpiryDate:              { type: 'date',     string: 'lease.field.new_expiry_date' },
  newTermMonths:              { type: 'integer',  string: 'lease.field.new_term_months' },
  newFixedPaymentAmount:      { type: 'decimal',  string: 'lease.field.new_payment' },
  newDiscountRatePct:         { type: 'decimal',  string: 'lease.field.new_discount_rate' },
  newScopeDescription:        { type: 'text',     string: 'lease.field.new_scope' },
  currencyCode:               { type: 'string',   string: 'lease.field.currency' },
  revisedLeaseLiability:      { type: 'decimal',  string: 'lease.field.revised_liability' },
  revisedRouCarrying:         { type: 'decimal',  string: 'lease.field.revised_rou' },
  cumulativeAdjustmentAmount: { type: 'decimal',  string: 'lease.field.cumulative_adjustment' },
  gainLossOnRemeasurement:    { type: 'decimal',  string: 'lease.field.gain_loss_remeasurement' },
  journalEntryId:             { type: 'many2one', string: 'lease.field.journal_entry',  reference: 'acc_journal_entries' },
  newScheduleStartSequence:   { type: 'integer',  string: 'lease.field.new_schedule_start' },
  state:                      { type: 'enum',     string: 'lease.field.state' },
  approvedByUserId:           { type: 'many2one', string: 'lease.field.approved_by',    reference: 'users' },
  appliedAt:                  { type: 'datetime', string: 'lease.field.applied_at' },
  rationale:                  { type: 'text',     string: 'lease.field.rationale' },
}

// ─── View assembly ─────────────────────────────────────────────────
const leaseViews = auto('lease', 'Lease', leaseFields, {
  orderBy: ['-commencementDate', 'code'],
  filters: [
    { name: 'lease.filter.active',          domain: [['state', '=', 'active']] },
    { name: 'lease.filter.draft',           domain: [['state', '=', 'draft']] },
    { name: 'lease.filter.pending_signature', domain: [['state', '=', 'pending_signature']] },
    { name: 'lease.filter.modified',        domain: [['state', '=', 'modified']] },
    { name: 'lease.filter.ended',           domain: [['state', 'in', ['ended_normal', 'ended_early']]] },
    { name: 'lease.filter.lessee',          domain: [['partyRole', '=', 'lessee']] },
    { name: 'lease.filter.lessor',          domain: [['partyRole', '=', 'lessor']] },
    { name: 'lease.filter.real_estate',     domain: [['leaseKind', '=', 'real_estate']] },
    { name: 'lease.filter.short_term',      domain: [['classification', '=', 'short_term']] },
  ],
  formLayout: {
    tabs: [
      { name: 'lease.tab.identity',     groups: [{ columns: 2, fields: ['code','name','description','counterpartyId','partyRole','companyId','leaseKind','classification','state'] }] },
      { name: 'lease.tab.term',         groups: [{ columns: 2, fields: ['commencementDate','expiryDate','leaseTermMonths','hasRenewalOption','renewalOptionExercised','renewalProbabilityPct','endedAt','endReason'] }] },
      { name: 'lease.tab.payments',     groups: [{ columns: 2, fields: ['paymentFrequency','paymentInArrears','fixedPaymentAmount','paymentIncrementPct','advancePaymentsMade','initialDirectCosts','leaseIncentivesReceived','restorationProvision'] }] },
      { name: 'lease.tab.discount',     groups: [{ columns: 2, fields: ['discountRatePct','discountRateSource'] }] },
      { name: 'lease.tab.amounts',      groups: [{ columns: 2, fields: ['currencyCode','presentValueLeaseLiability','rouAssetInitialValue','leaseLiabilityCurrent','rouAssetCarryingValue'] }] },
      { name: 'lease.tab.posting',      groups: [{ columns: 2, fields: ['rouAssetId','rouAssetAccountId','leaseLiabilityAccountId','interestExpenseAccountId','depreciationExpenseAccountId','journalId'] }] },
      { name: 'lease.tab.analytic',     groups: [{ columns: 2, fields: ['departmentId','branchId','projectId','analyticAccountId'] }] },
    ],
  },
  smartButtons: [
    { label: 'lease.smart.schedules',     icon: 'calendar-days', model: 'acc_lease_schedules',     domain: [['leaseId', '=', '$id']] },
    { label: 'lease.smart.payments',      icon: 'banknote',      model: 'acc_lease_payments',      domain: [['leaseId', '=', '$id']] },
    { label: 'lease.smart.modifications', icon: 'edit-3',        model: 'acc_lease_modifications', domain: [['leaseId', '=', '$id']] },
  ],
  kanban: { groupBy: 'state', cardFields: ['code', 'name', 'counterpartyId', 'classification', 'leaseLiabilityCurrent', 'expiryDate'] },
})

const scheduleViews = auto('leaseschedule', 'LeaseSchedule', scheduleFields, {
  orderBy: ['leaseId', 'sequence'],
  filters: [
    { name: 'lease.filter.scheduled',    domain: [['state', '=', 'scheduled']] },
    { name: 'lease.filter.pending_post', domain: [['state', '=', 'pending_post']] },
    { name: 'lease.filter.posted',       domain: [['state', '=', 'posted']] },
    { name: 'lease.filter.superseded',   domain: [['state', '=', 'superseded']] },
  ],
})

const paymentViews = auto('leasepayment', 'LeasePayment', paymentFields, {
  orderBy: ['-dueDate'],
  filters: [
    { name: 'lease.filter.payment_scheduled', domain: [['state', '=', 'scheduled']] },
    { name: 'lease.filter.payment_overdue',   domain: [['state', '=', 'overdue']] },
    { name: 'lease.filter.payment_paid',      domain: [['state', '=', 'paid']] },
    { name: 'lease.filter.variable',          domain: [['paymentKind', 'in', ['variable_cpi_truing', 'variable_usage']]] },
  ],
  kanban: { groupBy: 'state', cardFields: ['leaseId', 'paymentKind', 'amount', 'dueDate', 'state'] },
})

const modificationViews = auto('leasemodification', 'LeaseModification', modificationFields, {
  orderBy: ['-effectiveDate'],
  filters: [
    { name: 'lease.filter.mod_draft',     domain: [['state', '=', 'draft']] },
    { name: 'lease.filter.mod_pending',   domain: [['state', '=', 'pending_approval']] },
    { name: 'lease.filter.mod_applied',   domain: [['state', '=', 'applied']] },
    { name: 'lease.filter.mod_reversed',  domain: [['state', '=', 'reversed']] },
  ],
  formLayout: {
    tabs: [
      { name: 'lease.tab.identity',     groups: [{ columns: 2, fields: ['leaseId','sequence','modificationKind','treatment','effectiveDate','state','approvedByUserId','appliedAt'] }] },
      { name: 'lease.tab.changes',      groups: [{ columns: 2, fields: ['newExpiryDate','newTermMonths','newFixedPaymentAmount','newDiscountRatePct','newScopeDescription'] }] },
      { name: 'lease.tab.remeasurement',groups: [{ columns: 2, fields: ['currencyCode','revisedLeaseLiability','revisedRouCarrying','cumulativeAdjustmentAmount','gainLossOnRemeasurement'] }] },
      { name: 'lease.tab.posting',      groups: [{ columns: 2, fields: ['journalEntryId','newScheduleStartSequence','rationale'] }] },
    ],
  },
  kanban: { groupBy: 'state', cardFields: ['leaseId', 'modificationKind', 'treatment', 'effectiveDate', 'cumulativeAdjustmentAmount'] },
})

export const allLeaseViews = [
  ...leaseViews,
  ...scheduleViews,
  ...paymentViews,
  ...modificationViews,
]

export { allLeaseViews as allViews }
