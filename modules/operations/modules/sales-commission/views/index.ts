/**
 * Sales-commission module views — Plans, Tiers, Assignments, Accruals,
 * Splits, Payouts. Same view-builder shape as utm + sales.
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'sales-commission', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'sales-commission', is_default: true,
      definition: {
        id: `${id}.form`, name: id, type: 'form', model, edit: true,
        ...(buildHeader(opts?.smartButtons, opts?.actions) ? { header: buildHeader(opts?.smartButtons, opts?.actions) } : {}),
        fields: cols,
        layout: opts?.formLayout || { tabs: [{ name: 'comm.tab.details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] },
      },
    },
  ]
  if (opts?.kanban) {
    const k = opts.kanban
    const cardFields = k.cardFields ?? Object.keys(cols).slice(0, 5)
    const kanbanCols: ViewFieldMap = {}
    for (const f of cardFields) if (cols[f]) kanbanCols[f] = cols[f]
    out.push({
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'sales-commission', is_default: false,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 30, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

// ─── CommissionPlan ────────────────────────────────────────────────
const planFields: ViewFieldMap = {
  code:                        { type: 'string',   string: 'comm.field.code' },
  name:                        { type: 'string',   string: 'comm.field.name' },
  planKind:                    { type: 'enum',     string: 'comm.field.plan_kind' },
  description:                 { type: 'text',     string: 'comm.field.description' },
  salesTeamId:                 { type: 'many2one', string: 'comm.field.sales_team',     reference: 'ops_sales_teams' },
  appliesToRoleCode:           { type: 'string',   string: 'comm.field.role_code' },
  triggerEvent:                { type: 'enum',     string: 'comm.field.trigger_event' },
  recognitionLag:              { type: 'enum',     string: 'comm.field.recognition_lag' },
  calculationBasis:            { type: 'enum',     string: 'comm.field.calc_basis' },
  flatPercent:                 { type: 'decimal',  string: 'comm.field.flat_percent' },
  flatPerUnit:                 { type: 'decimal',  string: 'comm.field.flat_per_unit' },
  capPerPeriod:                { type: 'decimal',  string: 'comm.field.cap_per_period' },
  floorPerPeriod:              { type: 'decimal',  string: 'comm.field.floor_per_period' },
  capPerDeal:                  { type: 'decimal',  string: 'comm.field.cap_per_deal' },
  clawbackEnabled:             { type: 'boolean',  string: 'comm.field.clawback_enabled' },
  clawbackWindowDays:          { type: 'integer',  string: 'comm.field.clawback_window' },
  clawbackPolicy:              { type: 'enum',     string: 'comm.field.clawback_policy' },
  cycleCadence:                { type: 'enum',     string: 'comm.field.cycle_cadence' },
  cycleStartDay:               { type: 'integer',  string: 'comm.field.cycle_start_day' },
  effectiveFrom:               { type: 'date',     string: 'comm.field.effective_from' },
  effectiveTo:                 { type: 'date',     string: 'comm.field.effective_to' },
  stackable:                   { type: 'boolean',  string: 'comm.field.stackable' },
  priority:                    { type: 'integer',  string: 'comm.field.priority' },
  requiresApproval:            { type: 'boolean',  string: 'comm.field.requires_approval' },
  approvalPolicyId:            { type: 'many2one', string: 'comm.field.approval_policy', reference: 'acc_approval_policies' },
  commissionExpenseAccountId:  { type: 'many2one', string: 'comm.field.expense_account', reference: 'acc_accounts' },
  accrualLiabilityAccountId:   { type: 'many2one', string: 'comm.field.liability_account', reference: 'acc_accounts' },
  journalId:                   { type: 'many2one', string: 'comm.field.journal',           reference: 'acc_journals' },
  analyticAccountId:           { type: 'many2one', string: 'comm.field.analytic_account',  reference: 'acc_analytic_accounts' },
  payoutVia:                   { type: 'enum',     string: 'comm.field.payout_via' },
  currencyCode:                { type: 'string',   string: 'comm.field.currency' },
  isActive:                    { type: 'boolean',  string: 'comm.field.active' },
}

// ─── CommissionTier ────────────────────────────────────────────────
const tierFields: ViewFieldMap = {
  planId:                  { type: 'many2one', string: 'comm.field.plan', reference: 'ops_commission_plans' },
  sequence:                { type: 'integer',  string: 'comm.field.sequence' },
  label:                   { type: 'string',   string: 'comm.field.label' },
  tierKind:                { type: 'enum',     string: 'comm.field.tier_kind' },
  lowerBound:              { type: 'decimal',  string: 'comm.field.lower_bound' },
  upperBound:              { type: 'decimal',  string: 'comm.field.upper_bound' },
  rewardKind:              { type: 'enum',     string: 'comm.field.reward_kind' },
  percent:                 { type: 'decimal',  string: 'comm.field.percent' },
  flatPerUnit:             { type: 'decimal',  string: 'comm.field.flat_per_unit' },
  flatAmount:              { type: 'decimal',  string: 'comm.field.flat_amount' },
  acceleratorMultiplier:   { type: 'decimal',  string: 'comm.field.accelerator_multiplier' },
  isAdditiveOverPriorTier: { type: 'boolean',  string: 'comm.field.is_additive' },
  notes:                   { type: 'text',     string: 'comm.field.notes' },
}

// ─── CommissionAssignment ──────────────────────────────────────────
const assignmentFields: ViewFieldMap = {
  planId:                  { type: 'many2one', string: 'comm.field.plan',       reference: 'ops_commission_plans' },
  salesRepUserId:          { type: 'many2one', string: 'comm.field.sales_rep',  reference: 'users' },
  salesTeamId:             { type: 'many2one', string: 'comm.field.sales_team', reference: 'ops_sales_teams' },
  roleCode:                { type: 'string',   string: 'comm.field.role_code' },
  cycleStartDate:          { type: 'date',     string: 'comm.field.cycle_start' },
  cycleEndDate:            { type: 'date',     string: 'comm.field.cycle_end' },
  currencyCode:            { type: 'string',   string: 'comm.field.currency' },
  quotaAmount:             { type: 'decimal',  string: 'comm.field.quota_amount' },
  quotaUnits:              { type: 'integer',  string: 'comm.field.quota_units' },
  attainmentPct:           { type: 'decimal',  string: 'comm.field.attainment_pct', readonly: true },
  earnedToDate:            { type: 'decimal',  string: 'comm.field.earned_to_date', readonly: true },
  rateOverridePercent:     { type: 'decimal',  string: 'comm.field.rate_override' },
  capOverride:             { type: 'decimal',  string: 'comm.field.cap_override' },
  splitWeightPct:          { type: 'decimal',  string: 'comm.field.split_weight_pct' },
  state:                   { type: 'enum',     string: 'comm.field.state' },
  activatedAt:             { type: 'datetime', string: 'comm.field.activated_at',  readonly: true },
  terminatedAt:            { type: 'datetime', string: 'comm.field.terminated_at', readonly: true },
  repAcceptedAt:           { type: 'datetime', string: 'comm.field.rep_accepted_at', readonly: true },
  managerApprovedAt:       { type: 'datetime', string: 'comm.field.manager_approved_at', readonly: true },
  managerApprovedByUserId: { type: 'many2one', string: 'comm.field.manager_approved_by',  reference: 'users' },
}

// ─── CommissionAccrual ─────────────────────────────────────────────
const accrualFields: ViewFieldMap = {
  code:                    { type: 'string',   string: 'comm.field.code' },
  planId:                  { type: 'many2one', string: 'comm.field.plan',       reference: 'ops_commission_plans' },
  assignmentId:            { type: 'many2one', string: 'comm.field.assignment', reference: 'ops_commission_assignments' },
  accrualKind:             { type: 'enum',     string: 'comm.field.accrual_kind' },
  triggerEvent:            { type: 'string',   string: 'comm.field.trigger_event' },
  triggeredAt:             { type: 'datetime', string: 'comm.field.triggered_at' },
  sourceModel:             { type: 'string',   string: 'comm.field.source_model' },
  salesOrderId:            { type: 'many2one', string: 'comm.field.sales_order', reference: 'ops_sales_orders' },
  invoiceId:               { type: 'many2one', string: 'comm.field.invoice',     reference: 'acc_invoices' },
  paymentId:               { type: 'many2one', string: 'comm.field.payment',     reference: 'acc_payments' },
  currencyCode:            { type: 'string',   string: 'comm.field.currency' },
  basisAmount:             { type: 'decimal',  string: 'comm.field.basis_amount' },
  basisKind:               { type: 'string',   string: 'comm.field.basis_kind' },
  effectiveRatePct:        { type: 'decimal',  string: 'comm.field.effective_rate_pct' },
  grossEarnedAmount:       { type: 'decimal',  string: 'comm.field.gross_earned' },
  capAppliedAmount:        { type: 'decimal',  string: 'comm.field.cap_applied' },
  netAccrualAmount:        { type: 'decimal',  string: 'comm.field.net_amount' },
  state:                   { type: 'enum',     string: 'comm.field.state' },
  approvedAt:              { type: 'datetime', string: 'comm.field.approved_at',  readonly: true },
  paidAt:                  { type: 'datetime', string: 'comm.field.paid_at',      readonly: true },
  payoutId:                { type: 'many2one', string: 'comm.field.payout',       reference: 'ops_commission_payouts' },
  reversesAccrualId:       { type: 'many2one', string: 'comm.field.reverses',     reference: 'ops_commission_accruals' },
  journalEntryId:          { type: 'many2one', string: 'comm.field.journal_entry', reference: 'acc_journal_entries' },
  notes:                   { type: 'text',     string: 'comm.field.notes' },
}

// ─── CommissionSplit ───────────────────────────────────────────────
const splitFields: ViewFieldMap = {
  accrualId:       { type: 'many2one', string: 'comm.field.accrual',     reference: 'ops_commission_accruals' },
  sequence:        { type: 'integer',  string: 'comm.field.sequence' },
  salesRepUserId:  { type: 'many2one', string: 'comm.field.sales_rep',   reference: 'users' },
  partnerId:       { type: 'many2one', string: 'comm.field.partner',     reference: 'contacts' },
  salesTeamId:     { type: 'many2one', string: 'comm.field.sales_team',  reference: 'ops_sales_teams' },
  roleCode:        { type: 'string',   string: 'comm.field.role_code' },
  splitKind:       { type: 'enum',     string: 'comm.field.split_kind' },
  splitPct:        { type: 'decimal',  string: 'comm.field.split_pct' },
  netAmount:       { type: 'decimal',  string: 'comm.field.net_amount' },
  currencyCode:    { type: 'string',   string: 'comm.field.currency' },
  payoutId:        { type: 'many2one', string: 'comm.field.payout',      reference: 'ops_commission_payouts' },
  state:           { type: 'enum',     string: 'comm.field.state' },
}

// ─── CommissionPayout ──────────────────────────────────────────────
const payoutFields: ViewFieldMap = {
  code:                    { type: 'string',   string: 'comm.field.code' },
  salesRepUserId:          { type: 'many2one', string: 'comm.field.sales_rep',  reference: 'users' },
  salesTeamId:             { type: 'many2one', string: 'comm.field.sales_team', reference: 'ops_sales_teams' },
  cycleStartDate:          { type: 'date',     string: 'comm.field.cycle_start' },
  cycleEndDate:            { type: 'date',     string: 'comm.field.cycle_end' },
  payoutDate:              { type: 'date',     string: 'comm.field.payout_date' },
  accrualCount:            { type: 'integer',  string: 'comm.field.accrual_count', readonly: true },
  grossAmount:             { type: 'decimal',  string: 'comm.field.gross_amount' },
  clawbackAmount:          { type: 'decimal',  string: 'comm.field.clawback_amount' },
  adjustmentAmount:        { type: 'decimal',  string: 'comm.field.adjustment_amount' },
  netAmount:               { type: 'decimal',  string: 'comm.field.net_amount' },
  currencyCode:            { type: 'string',   string: 'comm.field.currency' },
  taxWithholdingAmount:    { type: 'decimal',  string: 'comm.field.tax_withholding' },
  payoutVia:               { type: 'enum',     string: 'comm.field.payout_via' },
  payrollPeriodCode:       { type: 'string',   string: 'comm.field.payroll_period' },
  paymentRunId:            { type: 'many2one', string: 'comm.field.payment_run',         reference: 'acc_payment_runs' },
  paymentInstructionId:    { type: 'many2one', string: 'comm.field.payment_instruction', reference: 'acc_payment_instructions' },
  state:                   { type: 'enum',     string: 'comm.field.state' },
  approvalRunId:           { type: 'many2one', string: 'comm.field.approval_run',        reference: 'acc_approval_runs' },
  paidAt:                  { type: 'datetime', string: 'comm.field.paid_at',     readonly: true },
  repViewedAt:             { type: 'datetime', string: 'comm.field.rep_viewed_at',       readonly: true },
  repAcknowledgedAt:       { type: 'datetime', string: 'comm.field.rep_acknowledged_at', readonly: true },
  disputeFiled:            { type: 'boolean',  string: 'comm.field.dispute_filed' },
  disputeReason:           { type: 'string',   string: 'comm.field.dispute_reason' },
  journalEntryId:          { type: 'many2one', string: 'comm.field.journal_entry',       reference: 'acc_journal_entries' },
  notes:                   { type: 'text',     string: 'comm.field.notes' },
}

// ─── View assembly ─────────────────────────────────────────────────
const planViews = auto('commissionplan', 'CommissionPlan', planFields, {
  orderBy: ['priority', 'code'],
  filters: [
    { name: 'comm.filter.active',    domain: [['isActive', '=', true]] },
    { name: 'comm.filter.stackable', domain: [['stackable', '=', true]] },
    { name: 'comm.filter.spiff',     domain: [['planKind', '=', 'spiff']] },
  ],
  formLayout: {
    tabs: [
      { name: 'comm.tab.identity',     groups: [{ columns: 2, fields: ['code','name','planKind','description','salesTeamId','appliesToRoleCode','effectiveFrom','effectiveTo','isActive','priority','stackable'] }] },
      { name: 'comm.tab.trigger',      groups: [{ columns: 2, fields: ['triggerEvent','recognitionLag','cycleCadence','cycleStartDay'] }] },
      { name: 'comm.tab.calculation',  groups: [{ columns: 2, fields: ['calculationBasis','flatPercent','flatPerUnit','capPerPeriod','floorPerPeriod','capPerDeal'] }] },
      { name: 'comm.tab.clawback',     groups: [{ columns: 2, fields: ['clawbackEnabled','clawbackWindowDays','clawbackPolicy'] }] },
      { name: 'comm.tab.approval',     groups: [{ columns: 2, fields: ['requiresApproval','approvalPolicyId'] }] },
      { name: 'comm.tab.posting',      groups: [{ columns: 2, fields: ['commissionExpenseAccountId','accrualLiabilityAccountId','journalId','analyticAccountId','payoutVia','currencyCode'] }] },
    ],
  },
  smartButtons: [
    { label: 'comm.smart.tiers',       icon: 'bar-chart-3', model: 'ops_commission_tiers',       domain: [['planId', '=', '$id']] },
    { label: 'comm.smart.assignments', icon: 'user-cog',    model: 'ops_commission_assignments', domain: [['planId', '=', '$id']] },
    { label: 'comm.smart.accruals',    icon: 'piggy-bank',  model: 'ops_commission_accruals',    domain: [['planId', '=', '$id']] },
  ],
  kanban: { groupBy: 'planKind', cardFields: ['name', 'code', 'planKind', 'salesTeamId', 'flatPercent', 'isActive'] },
})

const tierViews = auto('commissiontier', 'CommissionTier', tierFields, {
  orderBy: ['planId', 'sequence'],
})

const assignmentViews = auto('commissionassignment', 'CommissionAssignment', assignmentFields, {
  orderBy: ['-cycleStartDate', 'salesRepUserId'],
  filters: [
    { name: 'comm.filter.active',     domain: [['state', '=', 'active']] },
    { name: 'comm.filter.completed',  domain: [['state', '=', 'completed']] },
    { name: 'comm.filter.my_assignments', domain: [['salesRepUserId', '=', '$uid']] },
  ],
  smartButtons: [
    { label: 'comm.smart.accruals', icon: 'piggy-bank', model: 'ops_commission_accruals', domain: [['assignmentId', '=', '$id']] },
  ],
  kanban: { groupBy: 'state', cardFields: ['salesRepUserId', 'planId', 'cycleEndDate', 'attainmentPct', 'earnedToDate'] },
})

const accrualViews = auto('commissionaccrual', 'CommissionAccrual', accrualFields, {
  orderBy: ['-triggeredAt'],
  filters: [
    { name: 'comm.filter.provisional',  domain: [['state', '=', 'provisional']] },
    { name: 'comm.filter.approved',     domain: [['state', '=', 'approved']] },
    { name: 'comm.filter.locked',       domain: [['state', '=', 'locked_for_payout']] },
    { name: 'comm.filter.paid',         domain: [['state', '=', 'paid']] },
    { name: 'comm.filter.clawbacks',    domain: [['accrualKind', '=', 'clawback']] },
    { name: 'comm.filter.spiffs',       domain: [['accrualKind', '=', 'spiff_bonus']] },
    { name: 'comm.filter.disputed',     domain: [['state', '=', 'disputed']] },
  ],
  smartButtons: [
    { label: 'comm.smart.splits',  icon: 'split',       model: 'ops_commission_splits',     domain: [['accrualId', '=', '$id']] },
  ],
  kanban: { groupBy: 'state', cardFields: ['code', 'accrualKind', 'netAccrualAmount', 'state', 'triggeredAt'] },
})

const splitViews = auto('commissionsplit', 'CommissionSplit', splitFields, {
  orderBy: ['accrualId', 'sequence'],
  filters: [
    { name: 'comm.filter.my_splits', domain: [['salesRepUserId', '=', '$uid']] },
    { name: 'comm.filter.paid',      domain: [['state', '=', 'paid']] },
    { name: 'comm.filter.disputed',  domain: [['state', '=', 'disputed']] },
  ],
})

const payoutViews = auto('commissionpayout', 'CommissionPayout', payoutFields, {
  orderBy: ['-cycleEndDate'],
  filters: [
    { name: 'comm.filter.draft',              domain: [['state', '=', 'draft']] },
    { name: 'comm.filter.pending_approval',   domain: [['state', '=', 'pending_approval']] },
    { name: 'comm.filter.queued_for_payment', domain: [['state', '=', 'queued_for_payment']] },
    { name: 'comm.filter.paid',               domain: [['state', '=', 'paid']] },
    { name: 'comm.filter.disputed',           domain: [['disputeFiled', '=', true]] },
    { name: 'comm.filter.my_payouts',         domain: [['salesRepUserId', '=', '$uid']] },
  ],
  formLayout: {
    tabs: [
      { name: 'comm.tab.identity',      groups: [{ columns: 2, fields: ['code','salesRepUserId','salesTeamId','cycleStartDate','cycleEndDate','payoutDate','state'] }] },
      { name: 'comm.tab.composition',   groups: [{ columns: 2, fields: ['accrualCount','grossAmount','clawbackAmount','adjustmentAmount','netAmount','currencyCode','taxWithholdingAmount'] }] },
      { name: 'comm.tab.routing',       groups: [{ columns: 2, fields: ['payoutVia','payrollPeriodCode','paymentRunId','paymentInstructionId'] }] },
      { name: 'comm.tab.review',        groups: [{ columns: 2, fields: ['approvalRunId','paidAt','repViewedAt','repAcknowledgedAt','disputeFiled','disputeReason'] }] },
      { name: 'comm.tab.posting',       groups: [{ columns: 2, fields: ['journalEntryId','notes'] }] },
    ],
  },
  kanban: { groupBy: 'state', cardFields: ['code', 'salesRepUserId', 'netAmount', 'state', 'payoutDate'] },
})

export const allSalesCommissionViews = [
  ...planViews,
  ...tierViews,
  ...assignmentViews,
  ...accrualViews,
  ...splitViews,
  ...payoutViews,
]

export { allSalesCommissionViews as allViews }
