/**
 * UTM module views — Sources, Mediums, Campaigns, Content, Terms.
 * Reuses the same compact view-builder shape as accounting and sales.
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
  id: string,
  model: string,
  cols: ViewFieldMap,
  opts?: {
    orderBy?: string[]
    filters?: any[]
    formLayout?: FormLayout
    smartButtons?: SmartButton[]
    kanban?: KanbanOpts
  },
) => {
  const out: any[] = [
    {
      id: `${id}.list`, name: id, model, type: 'list', module: 'utm', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'utm', is_default: true,
      definition: {
        id: `${id}.form`, name: id, type: 'form', model, edit: true,
        ...(buildHeader(opts?.smartButtons) ? { header: buildHeader(opts?.smartButtons) } : {}),
        fields: cols,
        layout: opts?.formLayout || { tabs: [{ name: 'utm.tab.details', groups: [{ columns: 2, fields: Object.keys(cols) }] }] },
      },
    },
  ]
  if (opts?.kanban) {
    const k = opts.kanban
    const cardFields = k.cardFields ?? Object.keys(cols).slice(0, 5)
    const kanbanCols: ViewFieldMap = {}
    for (const f of cardFields) if (cols[f]) kanbanCols[f] = cols[f]
    out.push({
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'utm', is_default: false,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 30, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

// ─── UtmSource ─────────────────────────────────────────────────────
const sourceFields: ViewFieldMap = {
  code:            { type: 'string',   string: 'utm.field.code' },
  name:            { type: 'string',   string: 'utm.field.name' },
  sourceKind:      { type: 'enum',     string: 'utm.field.source_kind' },
  channelGroup:    { type: 'enum',     string: 'utm.field.channel_group' },
  domain:          { type: 'string',   string: 'utm.field.domain' },
  aliases:         { type: 'tags',     string: 'utm.field.aliases' },
  logoUrl:         { type: 'string',   string: 'utm.field.logo_url' },
  iconName:        { type: 'string',   string: 'utm.field.icon' },
  color:           { type: 'color',    string: 'utm.field.color' },
  isPaidChannel:   { type: 'boolean',  string: 'utm.field.is_paid' },
  costApiProvider: { type: 'string',   string: 'utm.field.cost_api_provider' },
  costApiAccountId:{ type: 'string',   string: 'utm.field.cost_api_account_id' },
  visitsLast30d:   { type: 'integer',  string: 'utm.field.visits_30d',  readonly: true },
  leadsLast30d:    { type: 'integer',  string: 'utm.field.leads_30d',   readonly: true },
  salesLast30d:    { type: 'integer',  string: 'utm.field.sales_30d',   readonly: true },
  revenueLast30d:  { type: 'decimal',  string: 'utm.field.revenue_30d', readonly: true },
  costLast30d:     { type: 'decimal',  string: 'utm.field.cost_30d',    readonly: true },
  roasLast30d:     { type: 'decimal',  string: 'utm.field.roas_30d',    readonly: true },
  isActive:        { type: 'boolean',  string: 'utm.field.active' },
}

// ─── UtmMedium ─────────────────────────────────────────────────────
const mediumFields: ViewFieldMap = {
  code:           { type: 'string',   string: 'utm.field.code' },
  name:           { type: 'string',   string: 'utm.field.name' },
  mediumKind:     { type: 'enum',     string: 'utm.field.medium_kind' },
  channelGroup:   { type: 'enum',     string: 'utm.field.channel_group' },
  isPaid:         { type: 'boolean',  string: 'utm.field.is_paid' },
  isTrackable:    { type: 'boolean',  string: 'utm.field.is_trackable' },
  aliases:        { type: 'tags',     string: 'utm.field.aliases' },
  icon:           { type: 'string',   string: 'utm.field.icon' },
  color:          { type: 'color',    string: 'utm.field.color' },
  isActive:       { type: 'boolean',  string: 'utm.field.active' },
}

// ─── UtmCampaign ───────────────────────────────────────────────────
const campaignFields: ViewFieldMap = {
  code:                  { type: 'string',   string: 'utm.field.code' },
  name:                  { type: 'string',   string: 'utm.field.name' },
  campaignKind:          { type: 'enum',     string: 'utm.field.campaign_kind' },
  marketingCampaignId:   { type: 'many2one', string: 'utm.field.marketing_campaign', reference: 'marketing_campaigns' },
  parentCampaignId:      { type: 'many2one', string: 'utm.field.parent_campaign',    reference: 'ops_utm_campaigns' },
  salesTeamId:           { type: 'many2one', string: 'utm.field.sales_team',         reference: 'ops_sales_teams' },
  ownerUserId:           { type: 'many2one', string: 'utm.field.owner',              reference: 'users' },
  analyticAccountId:     { type: 'many2one', string: 'utm.field.analytic_account',   reference: 'acc_analytic_accounts' },
  startDate:             { type: 'date',     string: 'utm.field.start_date' },
  endDate:               { type: 'date',     string: 'utm.field.end_date' },
  currencyCode:          { type: 'string',   string: 'utm.field.currency' },
  plannedBudget:         { type: 'decimal',  string: 'utm.field.planned_budget' },
  committedSpend:        { type: 'decimal',  string: 'utm.field.committed_spend', readonly: true },
  actualSpend:           { type: 'decimal',  string: 'utm.field.actual_spend',    readonly: true },
  remainingBudget:       { type: 'decimal',  string: 'utm.field.remaining_budget',readonly: true },
  targetCpa:             { type: 'decimal',  string: 'utm.field.target_cpa' },
  targetRoas:            { type: 'decimal',  string: 'utm.field.target_roas' },
  targetLeads:           { type: 'integer',  string: 'utm.field.target_leads' },
  targetMqls:            { type: 'integer',  string: 'utm.field.target_mqls' },
  targetSqls:            { type: 'integer',  string: 'utm.field.target_sqls' },
  targetClosedDeals:     { type: 'integer',  string: 'utm.field.target_deals' },
  targetRevenue:         { type: 'decimal',  string: 'utm.field.target_revenue' },
  visits:                { type: 'integer',  string: 'utm.field.visits',      readonly: true },
  leads:                 { type: 'integer',  string: 'utm.field.leads',       readonly: true },
  mqls:                  { type: 'integer',  string: 'utm.field.mqls',        readonly: true },
  sqls:                  { type: 'integer',  string: 'utm.field.sqls',        readonly: true },
  closedDeals:           { type: 'integer',  string: 'utm.field.closed_deals', readonly: true },
  revenue:               { type: 'decimal',  string: 'utm.field.revenue',     readonly: true },
  cpa:                   { type: 'decimal',  string: 'utm.field.cpa',         readonly: true },
  roas:                  { type: 'decimal',  string: 'utm.field.roas',        readonly: true },
  conversionRate:        { type: 'decimal',  string: 'utm.field.conv_rate',   readonly: true },
  attributionModel:      { type: 'enum',     string: 'utm.field.attribution_model' },
  targetCountries:       { type: 'tags',     string: 'utm.field.target_countries' },
  targetAudienceTags:    { type: 'tags',     string: 'utm.field.target_audience' },
  landingPageUrl:        { type: 'string',   string: 'utm.field.landing_page' },
  state:                 { type: 'enum',     string: 'utm.field.state' },
  isActive:              { type: 'boolean',  string: 'utm.field.active' },
  description:           { type: 'text',     string: 'utm.field.description' },
}

// ─── UtmContent ────────────────────────────────────────────────────
const contentFields: ViewFieldMap = {
  code:               { type: 'string',   string: 'utm.field.code' },
  name:               { type: 'string',   string: 'utm.field.name' },
  campaignId:         { type: 'many2one', string: 'utm.field.campaign', reference: 'ops_utm_campaigns' },
  contentKind:        { type: 'enum',     string: 'utm.field.content_kind' },
  abExperimentCode:   { type: 'string',   string: 'utm.field.ab_experiment_code' },
  variantLabel:       { type: 'string',   string: 'utm.field.variant_label' },
  trafficSharePct:    { type: 'decimal',  string: 'utm.field.traffic_share_pct' },
  headline:           { type: 'string',   string: 'utm.field.headline' },
  bodyText:           { type: 'text',     string: 'utm.field.body_text' },
  callToAction:       { type: 'string',   string: 'utm.field.cta' },
  creativeUrl:        { type: 'string',   string: 'utm.field.creative_url' },
  previewImageUrl:    { type: 'string',   string: 'utm.field.preview_url' },
  impressions:        { type: 'integer',  string: 'utm.field.impressions', readonly: true },
  clicks:             { type: 'integer',  string: 'utm.field.clicks',      readonly: true },
  conversions:        { type: 'integer',  string: 'utm.field.conversions', readonly: true },
  revenue:            { type: 'decimal',  string: 'utm.field.revenue',     readonly: true },
  ctr:                { type: 'decimal',  string: 'utm.field.ctr',         readonly: true },
  conversionRate:     { type: 'decimal',  string: 'utm.field.conv_rate',   readonly: true },
  isWinner:           { type: 'boolean',  string: 'utm.field.is_winner' },
  isActive:           { type: 'boolean',  string: 'utm.field.active' },
}

// ─── UtmTerm ───────────────────────────────────────────────────────
const termFields: ViewFieldMap = {
  term:             { type: 'string',   string: 'utm.field.term' },
  normalizedTerm:   { type: 'string',   string: 'utm.field.normalized_term' },
  campaignId:       { type: 'many2one', string: 'utm.field.campaign', reference: 'ops_utm_campaigns' },
  termKind:         { type: 'enum',     string: 'utm.field.term_kind' },
  matchType:        { type: 'enum',     string: 'utm.field.match_type' },
  bidAmount:        { type: 'decimal',  string: 'utm.field.bid_amount' },
  bidCurrencyCode:  { type: 'string',   string: 'utm.field.bid_currency' },
  qualityScore:     { type: 'integer',  string: 'utm.field.quality_score' },
  avgPositionRank:  { type: 'decimal',  string: 'utm.field.avg_position' },
  impressions:      { type: 'integer',  string: 'utm.field.impressions', readonly: true },
  clicks:           { type: 'integer',  string: 'utm.field.clicks',      readonly: true },
  conversions:      { type: 'integer',  string: 'utm.field.conversions', readonly: true },
  revenue:          { type: 'decimal',  string: 'utm.field.revenue',     readonly: true },
  cost:             { type: 'decimal',  string: 'utm.field.cost',        readonly: true },
  ctr:              { type: 'decimal',  string: 'utm.field.ctr',         readonly: true },
  language:         { type: 'string',   string: 'utm.field.language' },
  country:          { type: 'string',   string: 'utm.field.country' },
  isActive:         { type: 'boolean',  string: 'utm.field.active' },
}

// ─── View assembly ─────────────────────────────────────────────────
const sourceViews = auto('utmsource', 'UtmSource', sourceFields, {
  orderBy: ['channelGroup', 'name'],
  filters: [
    { name: 'utm.filter.active',         domain: [['isActive', '=', true]] },
    { name: 'utm.filter.paid',           domain: [['isPaidChannel', '=', true]] },
    { name: 'utm.filter.organic_search', domain: [['channelGroup', '=', 'organic_search']] },
    { name: 'utm.filter.paid_social',    domain: [['channelGroup', '=', 'paid_social']] },
    { name: 'utm.filter.email',          domain: [['channelGroup', '=', 'email']] },
  ],
  kanban: { groupBy: 'channelGroup', cardFields: ['name', 'code', 'sourceKind', 'isPaidChannel', 'roasLast30d'] },
})

const mediumViews = auto('utmmedium', 'UtmMedium', mediumFields, {
  orderBy: ['channelGroup', 'name'],
  filters: [
    { name: 'utm.filter.active', domain: [['isActive', '=', true]] },
    { name: 'utm.filter.paid',   domain: [['isPaid', '=', true]] },
  ],
})

const campaignViews = auto('utmcampaign', 'UtmCampaign', campaignFields, {
  orderBy: ['-startDate'],
  filters: [
    { name: 'utm.filter.active',      domain: [['state', 'in', ['active', 'in_review', 'approved']]] },
    { name: 'utm.filter.draft',       domain: [['state', '=', 'draft']] },
    { name: 'utm.filter.completed',   domain: [['state', '=', 'completed']] },
    { name: 'utm.filter.over_budget', domain: [['remainingBudget', '<', 0]] },
    { name: 'utm.filter.my_team',     domain: [['salesTeamId.members', 'contains', '$uid']] },
  ],
  formLayout: {
    tabs: [
      { name: 'utm.tab.identity',     groups: [{ columns: 2, fields: ['code','name','campaignKind','state','description','parentCampaignId','marketingCampaignId'] }] },
      { name: 'utm.tab.scope',        groups: [{ columns: 2, fields: ['salesTeamId','ownerUserId','analyticAccountId','startDate','endDate','currencyCode','targetCountries','targetAudienceTags'] }] },
      { name: 'utm.tab.budget',       groups: [{ columns: 2, fields: ['plannedBudget','committedSpend','actualSpend','remainingBudget','targetCpa','targetRoas'] }] },
      { name: 'utm.tab.targets',      groups: [{ columns: 2, fields: ['targetLeads','targetMqls','targetSqls','targetClosedDeals','targetRevenue'] }] },
      { name: 'utm.tab.actuals',      groups: [{ columns: 2, fields: ['visits','leads','mqls','sqls','closedDeals','revenue','cpa','roas','conversionRate'] }] },
      { name: 'utm.tab.attribution',  groups: [{ columns: 1, fields: ['attributionModel','landingPageUrl'] }] },
    ],
  },
  smartButtons: [
    { label: 'utm.smart.content',  icon: 'image',    model: 'ops_utm_contents',  domain: [['campaignId', '=', '$id']] },
    { label: 'utm.smart.terms',    icon: 'hash',     model: 'ops_utm_terms',     domain: [['campaignId', '=', '$id']] },
    { label: 'utm.smart.deals',    icon: 'shopping-cart', model: 'ops_sales_orders', domain: [['utmCampaignId', '=', '$id']] },
    { label: 'utm.smart.leads',    icon: 'briefcase', model: 'crm_leads',        domain: [['campaignId', '=', '$id']] },
  ],
  kanban: { groupBy: 'state', cardFields: ['name', 'code', 'campaignKind', 'plannedBudget', 'roas', 'state'] },
})

const contentViews = auto('utmcontent', 'UtmContent', contentFields, {
  orderBy: ['campaignId', 'abExperimentCode', 'variantLabel'],
  filters: [
    { name: 'utm.filter.active',         domain: [['isActive', '=', true]] },
    { name: 'utm.filter.winners',        domain: [['isWinner', '=', true]] },
    { name: 'utm.filter.ab_experiments', domain: [['abExperimentCode', '!=', null]] },
  ],
  kanban: { groupBy: 'campaignId', cardFields: ['name', 'variantLabel', 'ctr', 'conversionRate', 'isWinner'] },
})

const termViews = auto('utmterm', 'UtmTerm', termFields, {
  orderBy: ['campaignId', 'term'],
  filters: [
    { name: 'utm.filter.active',        domain: [['isActive', '=', true]] },
    { name: 'utm.filter.high_quality',  domain: [['qualityScore', '>=', 7]] },
    { name: 'utm.filter.high_converters', domain: [['conversions', '>', 0]] },
  ],
})

export const allUtmViews = [
  ...sourceViews,
  ...mediumViews,
  ...campaignViews,
  ...contentViews,
  ...termViews,
]

export { allUtmViews as allViews }
