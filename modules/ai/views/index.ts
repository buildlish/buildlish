/**
 * ai module views — list + form (+ kanban where useful) for the 8
 * operator-facing models surfaced by menus/index.ts.
 *
 * Same `auto()` helper used everywhere else: list defaults to common
 * columns + filters, form auto-tabs from the field map, optional
 * kanban for stateful pipelines (AiRun by status, AiAgent by isActive).
 *
 * View IDs use the convention `<modelnamelowercase>.<type>` — view
 * resolution in the web app strips dots/underscores when matching.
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'ai', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'ai', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'ai', is_default: false,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 30, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

// ── Field maps ───────────────────────────────────────────────────────

const providerFields: FieldMap = {
  name:             { type: 'string',   string: 'Name' },
  kind:             { type: 'enum',     string: 'Kind' },                  // anthropic | openai | local | ...
  model:            { type: 'string',   string: 'Model' },                 // claude-sonnet-4-6, gpt-4o, ...
  baseUrl:          { type: 'string',   string: 'Base URL' },
  isActive:         { type: 'boolean',  string: 'Active' },
  defaultFor:       { type: 'enum',     string: 'Default for' },
  maxTokens:        { type: 'integer',  string: 'Max tokens' },
  temperature:      { type: 'decimal',  string: 'Temperature' },
  totalTokensUsed:  { type: 'integer',  string: 'Lifetime tokens', readonly: true },
  options:          { type: 'json',     string: 'Options' },
}

const credentialFields: FieldMap = {
  label:            { type: 'string',   string: 'Label' },
  providerId:       { type: 'many2one', string: 'Provider',     relation: 'llm_providers' },
  kind:             { type: 'enum',     string: 'Kind' },
  isActive:         { type: 'boolean',  string: 'Active' },
  expiresAt:        { type: 'datetime', string: 'Expires at' },
  lastUsedAt:       { type: 'datetime', string: 'Last used at', readonly: true },
  // secretEncrypted is intentionally NOT surfaced — the value is
  // server-side only; the form gets a "rotate" action elsewhere.
}

const skillFields: FieldMap = {
  code:               { type: 'string',   string: 'Code' },
  name:               { type: 'string',   string: 'Name' },
  sourceModule:       { type: 'string',   string: 'Source module' },
  sourceFile:         { type: 'string',   string: 'Source file' },
  systemPrompt:       { type: 'text',     string: 'System prompt' },
  inputSchema:        { type: 'json',     string: 'Input schema' },
  tools:              { type: 'json',     string: 'Tools' },
  providerId:         { type: 'many2one', string: 'Default provider', relation: 'llm_providers' },
  attachedNodes:      { type: 'json',     string: 'Attached nodes' },
  referenceFiles:     { type: 'json',     string: 'Reference files' },
  requires:           { type: 'json',     string: 'Requires' },
  usageCount:         { type: 'integer',  string: 'Runs',           readonly: true },
  successCount:       { type: 'integer',  string: 'Successes',      readonly: true },
  failureCount:       { type: 'integer',  string: 'Failures',       readonly: true },
  avgDurationMs:      { type: 'integer',  string: 'Avg duration ms',readonly: true },
  avgVerdictScore:    { type: 'decimal',  string: 'Avg verdict',    readonly: true },
  lastUsedAt:         { type: 'datetime', string: 'Last used',      readonly: true },
}

const agentFields: FieldMap = {
  code:           { type: 'string',   string: 'Code' },
  name:           { type: 'string',   string: 'Name' },
  sourceModule:   { type: 'string',   string: 'Source module' },
  persona:        { type: 'text',     string: 'Persona' },
  skills:         { type: 'json',     string: 'Skills' },
  scope:          { type: 'json',     string: 'Scope' },
  providerId:     { type: 'many2one', string: 'Provider',  relation: 'llm_providers' },
  defaultBudget:  { type: 'json',     string: 'Default budget' },
  isActive:       { type: 'boolean',  string: 'Active' },
}

const policyFields: FieldMap = {
  code:              { type: 'string',   string: 'Code' },
  name:              { type: 'string',   string: 'Name' },
  targetModel:       { type: 'string',   string: 'Target model' },
  event:             { type: 'string',   string: 'Event' },                       // create | update | delete | <custom>
  condition:         { type: 'text',     string: 'Condition' },
  cronExpression:    { type: 'string',   string: 'Cron' },
  agentCode:         { type: 'string',   string: 'Agent' },
  workflowCode:      { type: 'string',   string: 'Workflow' },
  inputTemplate:     { type: 'json',     string: 'Input template' },
  runAsUserId:       { type: 'many2one', string: 'Run as user',  relation: 'users' },
  runAsExpression:   { type: 'string',   string: 'Run as expr' },
  toolGrants:        { type: 'json',     string: 'Tool grants' },
  budget:            { type: 'json',     string: 'Budget' },
  requireApproval:   { type: 'boolean',  string: 'Approval' },
  mode:              { type: 'enum',     string: 'Mode' },                        // suggest | auto | gated
  cooldownSeconds:   { type: 'integer',  string: 'Cooldown s' },
}

const runFields: FieldMap = {
  agentCode:       { type: 'string',   string: 'Agent' },
  skillCode:       { type: 'string',   string: 'Skill' },
  triggerType:     { type: 'enum',     string: 'Trigger' },                     // manual | policy | cron | api
  triggerRef:      { type: 'string',   string: 'Trigger ref' },
  policyId:        { type: 'many2one', string: 'Policy',     relation: 'ai_policies' },
  parentRunId:     { type: 'many2one', string: 'Parent run', relation: 'ai_runs' },
  role:            { type: 'string',   string: 'Role' },
  runAsUserId:     { type: 'many2one', string: 'Run as',     relation: 'users' },
  status:          { type: 'enum',     string: 'Status' },                      // pending | running | succeeded | failed | cancelled
  failureReason:   { type: 'string',   string: 'Failure reason' },
  tokensUsed:      { type: 'integer',  string: 'Tokens',       readonly: true },
  toolCallsMade:   { type: 'integer',  string: 'Tool calls',   readonly: true },
  walltimeMs:      { type: 'integer',  string: 'Walltime ms',  readonly: true },
  estCostUsd:      { type: 'decimal',  string: 'Est cost USD', readonly: true },
  input:           { type: 'json',     string: 'Input' },
  output:          { type: 'json',     string: 'Output' },
  steps:           { type: 'json',     string: 'Steps' },
}

const toolGrantFields: FieldMap = {
  tool:              { type: 'string',  string: 'Tool' },
  personaCode:       { type: 'string',  string: 'Persona' },
  surfaceCode:       { type: 'string',  string: 'Surface' },
  requiresApproval:  { type: 'boolean', string: 'Requires approval' },
  note:              { type: 'text',    string: 'Note' },
}

const budgetFields: FieldMap = {
  period:            { type: 'enum',    string: 'Period' },              // daily | weekly | monthly
  granularity:       { type: 'enum',    string: 'Granularity' },         // tenant | user | agent | skill
  maxTokens:         { type: 'integer', string: 'Max tokens' },
  maxToolCalls:      { type: 'integer', string: 'Max tool calls' },
  maxRuns:           { type: 'integer', string: 'Max runs' },
  maxCostUsd:        { type: 'decimal', string: 'Max cost USD' },
  softWarnAt:        { type: 'decimal', string: 'Warn at %' },
  tokensUsed:        { type: 'integer', string: 'Tokens used',     readonly: true },
  toolCallsMade:     { type: 'integer', string: 'Tool calls used', readonly: true },
  runsMade:          { type: 'integer', string: 'Runs',            readonly: true },
  estCostUsd:        { type: 'decimal', string: 'Cost USD',        readonly: true },
  lastDenialAt:      { type: 'datetime',string: 'Last denial at',  readonly: true },
  lastDenialReason:  { type: 'string',  string: 'Last denial reason', readonly: true },
}

// ── Assembled views ─────────────────────────────────────────────────

export const allViews = [
  ...auto('llmprovider', 'LlmProvider', providerFields, {
    orderBy: ['name'],
    filters: [
      { id: 'active', name: 'Active', domain: [['isActive', '=', true]] },
    ],
    smartButtons: [
      { label: 'Credentials', icon: 'key-round', model: 'llm_credentials', domain: [['providerId', '=', '{id}']] },
      { label: 'Skills',      icon: 'wand-sparkles', model: 'ai_skills',   domain: [['providerId', '=', '{id}']] },
      { label: 'Agents',      icon: 'bot',           model: 'ai_agents',   domain: [['providerId', '=', '{id}']] },
    ],
  }),
  ...auto('llmcredential', 'LlmCredential', credentialFields, {
    orderBy: ['providerId', 'label'],
    filters: [
      { id: 'active',   name: 'Active',   domain: [['isActive', '=', true]] },
      { id: 'expiring', name: 'Expiring', domain: [['expiresAt', '<=', '{today_plus_30}']] },
    ],
  }),
  ...auto('aiskill', 'AiSkill', skillFields, {
    orderBy: ['sourceModule', 'code'],
    filters: [
      { id: 'high_usage', name: 'High usage', domain: [['usageCount', '>', 100]] },
      { id: 'failing',    name: 'Failing',    domain: [['failureCount', '>', 0]] },
    ],
    smartButtons: [
      { label: 'Runs', icon: 'play', model: 'ai_runs', domain: [['skillCode', '=', '{code}']] },
    ],
  }),
  ...auto('aiagent', 'AiAgent', agentFields, {
    orderBy: ['code'],
    filters: [
      { id: 'active', name: 'Active', domain: [['isActive', '=', true]] },
    ],
    smartButtons: [
      { label: 'Runs',     icon: 'play',     model: 'ai_runs',     domain: [['agentCode', '=', '{code}']] },
      { label: 'Policies', icon: 'shield',   model: 'ai_policies', domain: [['agentCode', '=', '{code}']] },
    ],
    kanban: {
      groupBy: 'isActive',
      cardFields: ['code', 'name', 'sourceModule', 'providerId', 'skills'],
      header: 'name',
      subtitle: 'sourceModule',
    },
  }),
  ...auto('aipolicy', 'AiPolicy', policyFields, {
    orderBy: ['code'],
    filters: [
      { id: 'auto',     name: 'Auto-run',  domain: [['mode', '=', 'auto']] },
      { id: 'suggest',  name: 'Suggest',   domain: [['mode', '=', 'suggest']] },
      { id: 'approval', name: 'Approval',  domain: [['requireApproval', '=', true]] },
    ],
  }),
  ...auto('airun', 'AiRun', runFields, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'running',    name: 'Running',    domain: [['status', '=', 'running']] },
      { id: 'succeeded',  name: 'Succeeded',  domain: [['status', '=', 'succeeded']] },
      { id: 'failed',     name: 'Failed',     domain: [['status', '=', 'failed']] },
      { id: 'last_24h',   name: 'Last 24h',   domain: [['createdAt', '>=', '{today_minus_1}']] },
      { id: 'expensive',  name: 'Over $1',    domain: [['estCostUsd', '>', 1]] },
    ],
    kanban: {
      groupBy: 'status',
      cardFields: ['agentCode', 'skillCode', 'triggerType', 'tokensUsed', 'estCostUsd', 'walltimeMs'],
      header: 'agentCode',
      subtitle: 'skillCode',
    },
  }),
  ...auto('aitoolgrant', 'AiToolGrant', toolGrantFields, {
    orderBy: ['tool'],
    filters: [
      { id: 'approval', name: 'Approval-gated', domain: [['requiresApproval', '=', true]] },
    ],
  }),
  ...auto('aibudget', 'AiBudget', budgetFields, {
    orderBy: ['period', 'granularity'],
    filters: [
      { id: 'denials_recent', name: 'Recent denials', domain: [['lastDenialAt', '!=', null]] },
    ],
  }),
]
