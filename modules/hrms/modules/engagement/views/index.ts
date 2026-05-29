/**
 * hrms.engagement views — survey template + question bank + campaigns
 * (centerpiece kanban), responses, engagement-score trend, drivers,
 * kudos feed, recognition awards, announcements.
 */
type FieldMap = Record<string, any>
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
  id: string, model: string, cols: FieldMap,
  opts?: { orderBy?: string[]; filters?: any[]; formLayout?: any; smartButtons?: SmartButton[]; actions?: string[]; listActions?: string[]; kanban?: KanbanOpts },
) => {
  const out: any[] = [
    {
      id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.engagement', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.engagement', is_default: true,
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
    const kanbanCols: FieldMap = {}
    for (const f of cardFields) if (cols[f]) kanbanCols[f] = cols[f]
    out.push({
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.engagement', is_default: true,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 50, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const templateFields: FieldMap = {
  code:                       { type: 'string',  string: 'Code' },
  name:                       { type: 'string',  string: 'Name' },
  templateKind:               { type: 'enum',    string: 'Kind' },
  cadence:                    { type: 'enum',    string: 'Cadence' },
  isAnonymous:                { type: 'boolean', string: 'Anonymous' },
  requireMinResponseN:        { type: 'integer', string: 'Min responses' },
  showAggregateToManager:     { type: 'boolean', string: 'Manager sees agg.' },
  showAggregateToEmployee:    { type: 'boolean', string: 'Employee sees agg.' },
  estimatedMinutes:           { type: 'integer', string: 'Est. minutes' },
  allowSkipQuestions:         { type: 'boolean', string: 'Allow skip' },
  randomiseQuestions:         { type: 'boolean', string: 'Randomise' },
  scoringFormula:             { type: 'text',    string: 'Scoring formula' },
  sequence:                   { type: 'integer', string: 'Sequence' },
  isActive:                   { type: 'boolean', string: 'Active' },
  version:                    { type: 'integer', string: 'Version' },
  introMessage:               { type: 'text',    string: 'Intro' },
  thankYouMessage:            { type: 'text',    string: 'Thank-you' },
  description:                { type: 'text',    string: 'Description' },
}

const questionFields: FieldMap = {
  templateId:          { type: 'many2one', string: 'Template', reference: 'hr_survey_templates' },
  code:                { type: 'string',   string: 'Code' },
  sequence:            { type: 'integer',  string: '#' },
  questionText:        { type: 'text',     string: 'Question' },
  helpText:            { type: 'text',     string: 'Help' },
  questionKind:        { type: 'enum',     string: 'Kind' },
  isRequired:          { type: 'boolean',  string: 'Required' },
  driverCode:          { type: 'string',   string: 'Driver' },
  weight:              { type: 'decimal',  string: 'Weight' },
  isFavourable:        { type: 'boolean',  string: 'Favourable phrasing' },
  reverseScored:       { type: 'boolean',  string: 'Reverse scored' },
  isBenchmarkQuestion: { type: 'boolean',  string: 'Benchmark' },
  isPiiCollecting:     { type: 'boolean',  string: 'Collects PII' },
  minLength:           { type: 'integer',  string: 'Min length' },
  maxLength:           { type: 'integer',  string: 'Max length' },
}

const campaignFields: FieldMap = {
  code:                       { type: 'string',   string: 'Code' },
  name:                       { type: 'string',   string: 'Name' },
  templateId:                 { type: 'many2one', string: 'Template',    reference: 'hr_survey_templates' },
  ownerEmployeeId:            { type: 'many2one', string: 'Owner',       reference: 'hr_employees' },
  companyId:                  { type: 'many2one', string: 'Company',     reference: 'companies' },
  audienceFilterDescription:  { type: 'string',   string: 'Audience' },
  launchAt:                   { type: 'datetime', string: 'Launch at' },
  closeAt:                    { type: 'datetime', string: 'Close at' },
  actualLaunchAt:             { type: 'datetime', string: 'Actual launch', readonly: true },
  actualCloseAt:              { type: 'datetime', string: 'Actual close',  readonly: true },
  remindAfterDays:            { type: 'integer',  string: 'Remind days' },
  remindAfterDaysFinal:       { type: 'integer',  string: 'Final reminder days' },
  invitedCount:               { type: 'integer',  string: 'Invited',     readonly: true },
  startedCount:               { type: 'integer',  string: 'Started',     readonly: true },
  submittedCount:             { type: 'integer',  string: 'Submitted',   readonly: true },
  responseRate:               { type: 'decimal',  string: 'Response %',  readonly: true },
  overallScore:               { type: 'decimal',  string: 'Score',       readonly: true },
  enpsScore:                  { type: 'integer',  string: 'eNPS',        readonly: true },
  promoterCount:              { type: 'integer',  string: 'Promoters',   readonly: true },
  passiveCount:               { type: 'integer',  string: 'Passives',    readonly: true },
  detractorCount:             { type: 'integer',  string: 'Detractors',  readonly: true },
  trendDelta:                 { type: 'decimal',  string: 'Δ vs prev' },
  previousCampaignId:         { type: 'many2one', string: 'Previous',    reference: 'hr_survey_campaigns' },
  shareAggregateAt:           { type: 'datetime', string: 'Shared at',   readonly: true },
  benchmarkDelta:             { type: 'decimal',  string: 'Δ vs bench' },
  state:                      { type: 'enum',     string: 'Status' },
  description:                { type: 'text',     string: 'Description' },
  privateNotes:               { type: 'text',     string: 'Private notes' },
}

const responseFields: FieldMap = {
  campaignId:         { type: 'many2one', string: 'Campaign',  reference: 'hr_survey_campaigns' },
  templateId:         { type: 'many2one', string: 'Template',  reference: 'hr_survey_templates' },
  employeeId:         { type: 'many2one', string: 'Employee',  reference: 'hr_employees' },
  isAnonymous:        { type: 'boolean',  string: 'Anonymous' },
  departmentId:       { type: 'many2one', string: 'Department',reference: 'hr_departments' },
  locationCode:       { type: 'string',   string: 'Location' },
  tenureBucket:       { type: 'string',   string: 'Tenure' },
  managerId:          { type: 'many2one', string: 'Manager',   reference: 'hr_employees' },
  invitedAt:          { type: 'datetime', string: 'Invited',   readonly: true },
  startedAt:          { type: 'datetime', string: 'Started',   readonly: true },
  submittedAt:        { type: 'datetime', string: 'Submitted', readonly: true },
  durationSeconds:    { type: 'integer',  string: 'Duration',  readonly: true },
  enpsScore:          { type: 'integer',  string: 'eNPS' },
  enpsCategory:       { type: 'enum',     string: 'Category' },
  overallScore:       { type: 'decimal',  string: 'Score' },
  sentimentScore:     { type: 'decimal',  string: 'Sentiment' },
  flagForFollowUp:    { type: 'boolean',  string: 'Flagged' },
  followUpReason:     { type: 'string',   string: 'Follow-up reason' },
  followedUpAt:       { type: 'datetime', string: 'Followed up at' },
  followedUpByEmployeeId: { type: 'many2one', string: 'Followed by', reference: 'hr_employees' },
  state:              { type: 'enum',     string: 'Status' },
}

const scoreFields: FieldMap = {
  employeeId:           { type: 'many2one', string: 'Employee',   reference: 'hr_employees' },
  teamManagerId:        { type: 'many2one', string: 'Team mgr',   reference: 'hr_employees' },
  departmentId:         { type: 'many2one', string: 'Department', reference: 'hr_departments' },
  companyId:            { type: 'many2one', string: 'Company',    reference: 'companies' },
  scope:                { type: 'enum',     string: 'Scope' },
  periodStart:          { type: 'date',     string: 'Period start' },
  periodEnd:            { type: 'date',     string: 'Period end' },
  sampleSize:           { type: 'integer',  string: 'N' },
  overallScore:         { type: 'decimal',  string: 'Score' },
  band:                 { type: 'enum',     string: 'Band' },
  enpsScore:            { type: 'integer',  string: 'eNPS' },
  promoterCount:        { type: 'integer',  string: 'Promoters' },
  passiveCount:         { type: 'integer',  string: 'Passives' },
  detractorCount:       { type: 'integer',  string: 'Detractors' },
  leadershipScore:      { type: 'decimal',  string: 'Leadership' },
  recognitionScore:     { type: 'decimal',  string: 'Recognition' },
  growthScore:          { type: 'decimal',  string: 'Growth' },
  autonomyScore:        { type: 'decimal',  string: 'Autonomy' },
  purposeScore:         { type: 'decimal',  string: 'Purpose' },
  wellbeingScore:       { type: 'decimal',  string: 'Wellbeing' },
  inclusionScore:       { type: 'decimal',  string: 'Inclusion' },
  communicationScore:   { type: 'decimal',  string: 'Communication' },
  trendDelta:           { type: 'decimal',  string: 'Δ vs prev' },
  previousScore:        { type: 'decimal',  string: 'Previous' },
  isLatest:             { type: 'boolean',  string: 'Latest?' },
}

const driverFields: FieldMap = {
  code:                  { type: 'string',  string: 'Code' },
  name:                  { type: 'string',  string: 'Name' },
  category:              { type: 'enum',    string: 'Category' },
  isCorporate:           { type: 'boolean', string: 'Corporate' },
  isManagerLevel:        { type: 'boolean', string: 'Manager-level' },
  isIndividualLevel:     { type: 'boolean', string: 'Individual' },
  impactOnRetention:     { type: 'decimal', string: 'Retention impact' },
  impactOnPerformance:   { type: 'decimal', string: 'Performance impact' },
  icon:                  { type: 'string',  string: 'Icon' },
  color:                 { type: 'color',   string: 'Color' },
  sequence:              { type: 'integer', string: 'Sequence' },
  isActive:              { type: 'boolean', string: 'Active' },
  description:           { type: 'text',    string: 'Description' },
}

const kudosFields: FieldMap = {
  fromEmployeeId:         { type: 'many2one', string: 'From',          reference: 'hr_employees' },
  toEmployeeId:           { type: 'many2one', string: 'To',            reference: 'hr_employees' },
  headline:               { type: 'string',   string: 'Headline' },
  message:                { type: 'text',     string: 'Message' },
  kudosType:              { type: 'enum',     string: 'Type' },
  companyValueCode:       { type: 'string',   string: 'Value' },
  appraisalCycleId:       { type: 'many2one', string: 'Cycle',         reference: 'hr_performance_cycles' },
  goalId:                 { type: 'many2one', string: 'Goal',          reference: 'hr_goals' },
  projectCode:            { type: 'string',   string: 'Project' },
  isPublic:               { type: 'boolean',  string: 'Public' },
  notifyManager:          { type: 'boolean',  string: 'Notify mgr' },
  pinnedToFeed:           { type: 'boolean',  string: 'Pinned' },
  reactionCount:          { type: 'integer',  string: 'Reactions', readonly: true },
  awardId:                { type: 'many2one', string: 'Award',         reference: 'hr_recognition_awards' },
  monetaryPoints:         { type: 'integer',  string: 'Points' },
  monetaryAmount:         { type: 'decimal',  string: 'Amount' },
  currencyCode:           { type: 'string',   string: 'Currency' },
  state:                  { type: 'enum',     string: 'Status' },
}

const awardFields: FieldMap = {
  code:                       { type: 'string',   string: 'Code' },
  name:                       { type: 'string',   string: 'Name' },
  awardKind:                  { type: 'enum',     string: 'Kind' },
  periodStart:                { type: 'date',     string: 'Period start' },
  periodEnd:                  { type: 'date',     string: 'Period end' },
  cycleId:                    { type: 'many2one', string: 'Cycle',          reference: 'hr_performance_cycles' },
  nominationOpen:             { type: 'boolean',  string: 'Nominations open' },
  nominationDeadline:         { type: 'date',     string: 'Nomination deadline' },
  nominationCriteria:         { type: 'text',     string: 'Criteria' },
  eligibilityRule:            { type: 'text',     string: 'Eligibility' },
  winnerEmployeeId:           { type: 'many2one', string: 'Winner',         reference: 'hr_employees' },
  nominationCount:            { type: 'integer',  string: 'Nominations',    readonly: true },
  monetaryAmount:             { type: 'decimal',  string: 'Award amount' },
  monetaryPoints:             { type: 'integer',  string: 'Points' },
  currencyCode:               { type: 'string',   string: 'Currency' },
  bonusId:                    { type: 'many2one', string: 'Bonus',          reference: 'hr_bonuses' },
  nonMonetaryReward:          { type: 'string',   string: 'Reward' },
  trophyImageUrl:             { type: 'image',    string: 'Trophy' },
  announcedAt:                { type: 'datetime', string: 'Announced',      readonly: true },
  publicAnnouncementMessage:  { type: 'text',     string: 'Announcement' },
  documentId:                 { type: 'many2one', string: 'Certificate',    reference: 'hr_documents' },
  state:                      { type: 'enum',     string: 'Status' },
  description:                { type: 'text',     string: 'Description' },
  privateNotes:               { type: 'text',     string: 'Private notes' },
}

const announcementFields: FieldMap = {
  code:                        { type: 'string',   string: 'Code' },
  title:                       { type: 'string',   string: 'Title' },
  summary:                     { type: 'string',   string: 'Summary' },
  announcementKind:            { type: 'enum',     string: 'Kind' },
  authoredByEmployeeId:        { type: 'many2one', string: 'Author',           reference: 'hr_employees' },
  publishedAt:                 { type: 'datetime', string: 'Published at' },
  expiresAt:                   { type: 'datetime', string: 'Expires at' },
  pinUntil:                    { type: 'datetime', string: 'Pin until' },
  sequence:                    { type: 'integer',  string: 'Sequence' },
  bannerImageUrl:              { type: 'image',    string: 'Banner' },
  iconUrl:                     { type: 'image',    string: 'Icon' },
  allowReactions:              { type: 'boolean',  string: 'Reactions' },
  allowComments:               { type: 'boolean',  string: 'Comments' },
  requireAcknowledgement:      { type: 'boolean',  string: 'Ack required' },
  isCriticalCommunication:     { type: 'boolean',  string: 'Critical' },
  viewCount:                   { type: 'integer',  string: 'Views',            readonly: true },
  reactionCount:               { type: 'integer',  string: 'Reactions',        readonly: true },
  commentCount:                { type: 'integer',  string: 'Comments',         readonly: true },
  acknowledgementCount:        { type: 'integer',  string: 'Acks',             readonly: true },
  acknowledgementRequiredCount:{ type: 'integer',  string: 'Acks required',    readonly: true },
  documentId:                  { type: 'many2one', string: 'Document',         reference: 'hr_documents' },
  surveyCampaignId:            { type: 'many2one', string: 'Survey',           reference: 'hr_survey_campaigns' },
  recognitionAwardId:          { type: 'many2one', string: 'Award',            reference: 'hr_recognition_awards' },
  body:                        { type: 'text',     string: 'Body' },
  tags:                        { type: 'tags',     string: 'Tags' },
  state:                       { type: 'enum',     string: 'Status' },
}

export const allHrmsEngagementViews = [
  ...auto('hrstpl',   'SurveyTemplate', templateFields, {
    orderBy: ['templateKind', 'code'],
    filters: [
      { id: 'enps',       name: 'eNPS',         domain: [['templateKind', '=', 'enps']] },
      { id: 'pulse',      name: 'Pulse',        domain: [['templateKind', '=', 'engagement_pulse']] },
      { id: 'active',     name: 'Active',       domain: [['isActive', '=', true]] },
    ],
    smartButtons: [
      { label: 'Questions', icon: 'list',  model: 'hr_survey_questions', domain: [['templateId', '=', '{id}']] },
      { label: 'Campaigns', icon: 'send',  model: 'hr_survey_campaigns', domain: [['templateId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'templateKind', cardFields: ['name', 'cadence', 'estimatedMinutes', 'isAnonymous'], header: 'name', subtitle: 'templateKind' },
  }),
  ...auto('hrsq',   'SurveyQuestion', questionFields, {
    orderBy: ['templateId', 'sequence'],
  }),
  ...auto('hrsc',   'SurveyCampaign', campaignFields, {
    orderBy: ['-launchAt'],
    filters: [
      { id: 'live',    name: 'Live',    domain: [['state', '=', 'live']] },
      { id: 'closed',  name: 'Closed',  domain: [['state', '=', 'closed']] },
      { id: 'shared',  name: 'Shared',  domain: [['state', '=', 'shared']] },
      { id: 'mine',    name: 'My campaigns', domain: [['ownerEmployeeId', '=', '{me}']] },
    ],
    actions: ['survey_campaign_launch', 'survey_campaign_close', 'survey_campaign_share_results'],
    smartButtons: [
      { label: 'Responses', icon: 'inbox', model: 'hr_survey_responses', domain: [['campaignId', '=', '{id}']] },
      { label: 'Scores',    icon: 'gauge', model: 'hr_engagement_scores', domain: [['sourceCampaignIds', '@>', '[{id}]']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['name', 'overallScore', 'enpsScore', 'responseRate', 'closeAt'], header: 'name', subtitle: 'enpsScore' },
  }),
  ...auto('hrsr',   'SurveyResponse', responseFields, {
    orderBy: ['-submittedAt'],
    filters: [
      { id: 'submitted', name: 'Submitted', domain: [['state', '=', 'submitted']] },
      { id: 'started',   name: 'Started',   domain: [['state', '=', 'started']] },
      { id: 'flagged',   name: 'Flagged',   domain: [['flagForFollowUp', '=', true]] },
      { id: 'detractor', name: 'Detractor', domain: [['enpsCategory', '=', 'detractor']] },
    ],
    actions: ['survey_response_submit'],
  }),
  ...auto('hres',   'EngagementScore', scoreFields, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'mine',      name: 'Mine',       domain: [['employeeId', '=', '{me}']] },
      { id: 'team',      name: 'My team',    domain: [['teamManagerId', '=', '{me}']] },
      { id: 'latest',    name: 'Latest',     domain: [['isLatest', '=', true]] },
      { id: 'at_risk',   name: 'At risk',    domain: [['band', 'in', ['at_risk', 'disengaged']]] },
    ],
    kanban: { groupBy: 'band', cardFields: ['employeeId', 'departmentId', 'overallScore', 'enpsScore', 'trendDelta'], header: 'employeeId', subtitle: 'band' },
  }),
  ...auto('hred',   'EngagementDriver', driverFields, {
    orderBy: ['sequence', 'code'],
  }),
  ...auto('hrk',    'Kudos', kudosFields, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'received', name: 'Received', domain: [['toEmployeeId', '=', '{me}']] },
      { id: 'sent',     name: 'Sent',     domain: [['fromEmployeeId', '=', '{me}']] },
      { id: 'pinned',   name: 'Pinned',   domain: [['pinnedToFeed', '=', true]] },
      { id: 'recent',   name: 'Last 30d', domain: [['createdAt', '>=', '{today_minus_30}']] },
    ],
    actions: ['kudos_post'],
    kanban: { groupBy: 'kudosType', cardFields: ['headline', 'toEmployeeId', 'fromEmployeeId', 'message', 'companyValueCode'], header: 'headline', subtitle: 'toEmployeeId' },
  }),
  ...auto('hrra',   'RecognitionAward', awardFields, {
    orderBy: ['-periodStart'],
    filters: [
      { id: 'open',      name: 'Nominations open', domain: [['state', '=', 'nominations_open']] },
      { id: 'announced', name: 'Announced',        domain: [['state', '=', 'announced']] },
      { id: 'mine_won',  name: 'I won',            domain: [['winnerEmployeeId', '=', '{me}']] },
    ],
    actions: ['recognition_award_announce'],
    kanban: { groupBy: 'awardKind', cardFields: ['name', 'periodStart', 'winnerEmployeeId', 'monetaryAmount', 'state'], header: 'name', subtitle: 'awardKind' },
  }),
  ...auto('hran',   'Announcement', announcementFields, {
    orderBy: ['-publishedAt'],
    filters: [
      { id: 'published', name: 'Published', domain: [['state', '=', 'published']] },
      { id: 'pinned',    name: 'Pinned',    domain: [['pinUntil', '>=', '{today}']] },
      { id: 'critical',  name: 'Critical',  domain: [['isCriticalCommunication', '=', true]] },
      { id: 'requires_ack', name: 'Requires ack', domain: [['requireAcknowledgement', '=', true]] },
    ],
    actions: ['announcement_publish', 'announcement_retract'],
    kanban: { groupBy: 'announcementKind', cardFields: ['title', 'summary', 'publishedAt', 'authoredByEmployeeId'], header: 'title', subtitle: 'announcementKind' },
  }),
]

export { allHrmsEngagementViews as allViews }
