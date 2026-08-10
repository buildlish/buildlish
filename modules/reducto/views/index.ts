/**
 * Reducto views — list / form / kanban for credentials, configs, and
 * parse jobs. Form layouts mirror the documents module: tabs for
 * Identity / Auth / Usage on credentials; Parse / Extract / Split /
 * Mapping on configs; Request / Response / Cost & timing on jobs.
 */

type ViewFieldMap = Record<string, any>
type FormLayout = { header?: any[]; tabs?: Array<{ name: string; groups: any[] }> }
type KanbanOpts = { groupBy: string; cardFields?: string[]; colorField?: string; header?: string; subtitle?: string }

const auto = (
  id: string,
  model: string,
  cols: ViewFieldMap,
  opts?: { orderBy?: string[]; filters?: any[]; formLayout?: FormLayout; actions?: string[]; kanban?: KanbanOpts },
) => {
  const out: any[] = [
    {
      id: `${id}.list`, name: id, model, type: 'list', module: 'reducto', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.name ? ['name'] : ['-createdAt']),
        fields: cols,
        filters: opts?.filters,
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'reducto', is_default: true,
      definition: {
        id: `${id}.form`, name: id, type: 'form', model, edit: true,
        ...(opts?.actions ? { header: { actions: opts.actions } } : {}),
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'reducto', is_default: false,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 30, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

// ─── ReductoCredential ───────────────────────────────────────────
const credentialViews = auto('reductocredential', 'ReductoCredential', {
  label:            { type: 'string',    string: 'reducto.field.label', required: true },
  environment:      { type: 'enum',      string: 'reducto.field.environment', widget: 'badge' },
  baseUrl:          { type: 'url',       string: 'reducto.field.base_url' },
  apiKeyEncrypted:  { type: 'password',  string: 'reducto.field.api_key' },
  secretCode:       { type: 'string',    string: 'reducto.field.secret_code', readonly: true },
  secretScope:      { type: 'enum',      string: 'reducto.field.secret_scope' },
  isDefault:        { type: 'boolean',   string: 'reducto.field.is_default' },
  isActive:         { type: 'boolean',   string: 'reducto.field.is_active' },
  lastUsedAt:       { type: 'datetime',  string: 'reducto.field.last_used_at', readonly: true },
  lastError:        { type: 'string',    string: 'reducto.field.last_error',   readonly: true },
  totalRequests:    { type: 'integer',   string: 'reducto.field.total_requests', readonly: true },
  totalPagesParsed: { type: 'integer',   string: 'reducto.field.total_pages',     readonly: true },
  totalSecondsBilled: { type: 'decimal', string: 'reducto.field.total_seconds',   readonly: true },
}, {
  orderBy: ['-isDefault', 'label'],
  filters: [
    { name: 'reducto.filter.active',     domain: [['isActive', '=', true]] },
    { name: 'reducto.filter.default',    domain: [['isDefault', '=', true]] },
    { name: 'reducto.filter.production', domain: [['environment', '=', 'production']] },
    { name: 'reducto.filter.sandbox',    domain: [['environment', '=', 'sandbox']] },
  ],
  actions: ['actionTestConnection'],
  formLayout: {
    tabs: [
      { name: 'reducto.tab.identity', groups: [
        { columns: 2, fields: ['label', 'environment', 'baseUrl', 'isDefault', 'isActive'] },
      ]},
      { name: 'reducto.tab.auth', groups: [
        { columns: 1, fields: ['apiKeyEncrypted'] },
        { columns: 2, fields: ['secretCode', 'secretScope'] },
      ]},
      { name: 'reducto.tab.usage', groups: [
        { columns: 2, fields: ['totalRequests', 'totalPagesParsed', 'totalSecondsBilled', 'lastUsedAt', 'lastError'] },
      ]},
    ],
  },
})

// ─── ReductoConfig ───────────────────────────────────────────────
const configViews = auto('reductoconfig', 'ReductoConfig', {
  code:                 { type: 'string',  string: 'reducto.field.code', required: true },
  name:                 { type: 'string',  string: 'reducto.field.name', required: true },
  mode:                 { type: 'enum',    string: 'reducto.field.mode', widget: 'badge', required: true },
  description:          { type: 'text',    string: 'reducto.field.description' },
  parseOptions:         { type: 'json',    string: 'reducto.field.parse_options' },
  extractSchema:        { type: 'json',    string: 'reducto.field.extract_schema' },
  extractSystemPrompt:  { type: 'text',    string: 'reducto.field.extract_prompt' },
  extractArrayMode:     { type: 'boolean', string: 'reducto.field.array_mode' },
  generateCitations:    { type: 'boolean', string: 'reducto.field.generate_citations' },
  splitDescription:     { type: 'json',    string: 'reducto.field.split_description' },
  fieldMapping:         { type: 'json',    string: 'reducto.field.field_mapping' },
  credentialId:         { type: 'many2one', string: 'reducto.field.credential', relation: 'ReductoCredential' },
  isDefault:            { type: 'boolean', string: 'reducto.field.is_default' },
  isActive:             { type: 'boolean', string: 'reducto.field.is_active' },
  isSystem:             { type: 'boolean', string: 'reducto.field.is_system', readonly: true },
  sequence:             { type: 'integer', string: 'reducto.field.sequence' },
  usageCount:           { type: 'integer', string: 'reducto.field.usage_count', readonly: true },
}, {
  orderBy: ['sequence', 'name'],
  filters: [
    { name: 'reducto.filter.active',  domain: [['isActive', '=', true]] },
    { name: 'reducto.filter.default', domain: [['isDefault', '=', true]] },
  ],
  formLayout: {
    tabs: [
      { name: 'reducto.tab.identity', groups: [
        { columns: 2, fields: ['code', 'name', 'mode', 'credentialId', 'sequence', 'isDefault', 'isActive'] },
        { columns: 1, fields: ['description'] },
      ]},
      { name: 'reducto.tab.parse',   groups: [{ columns: 1, fields: ['parseOptions'] }] },
      { name: 'reducto.tab.extract', groups: [
        { columns: 2, fields: ['extractArrayMode', 'generateCitations'] },
        { columns: 1, fields: ['extractSystemPrompt', 'extractSchema'] },
      ]},
      { name: 'reducto.tab.split',   groups: [{ columns: 1, fields: ['splitDescription'] }] },
      { name: 'reducto.tab.mapping', groups: [{ columns: 1, fields: ['fieldMapping'] }] },
    ],
  },
})

// ─── ReductoParseJob ─────────────────────────────────────────────
const jobViews = auto('reductoparsejob', 'ReductoParseJob', {
  code:             { type: 'string',   string: 'reducto.field.code', readonly: true },
  documentId:       { type: 'many2one', string: 'reducto.field.document', relation: 'Document' },
  documentTypeId:   { type: 'many2one', string: 'reducto.field.document_type', relation: 'DocumentType' },
  configId:         { type: 'many2one', string: 'reducto.field.config', relation: 'ReductoConfig' },
  credentialId:     { type: 'many2one', string: 'reducto.field.credential', relation: 'ReductoCredential' },
  mode:             { type: 'enum',     string: 'reducto.field.mode', widget: 'badge' },
  endpoint:         { type: 'string',   string: 'reducto.field.endpoint' },
  state:            { type: 'enum',     string: 'reducto.field.state', widget: 'badge' },
  errorMessage:     { type: 'string',   string: 'reducto.field.error_message' },
  httpStatus:       { type: 'integer',  string: 'reducto.field.http_status' },
  numPages:         { type: 'integer',  string: 'reducto.field.num_pages' },
  numSeconds:       { type: 'decimal',  string: 'reducto.field.num_seconds' },
  estimatedCostUsd: { type: 'decimal',  string: 'reducto.field.estimated_cost' },
  documentUrl:      { type: 'url',      string: 'reducto.field.document_url' },
  mimeType:         { type: 'string',   string: 'reducto.field.mime_type' },
  uploadedFileSize: { type: 'integer',  string: 'reducto.field.uploaded_file_size' },
  requestPayload:   { type: 'json',     string: 'reducto.field.request_payload' },
  responsePayload:  { type: 'json',     string: 'reducto.field.response_payload' },
  chunks:           { type: 'json',     string: 'reducto.field.chunks' },
  extractedFields:  { type: 'json',     string: 'reducto.field.extracted_fields' },
  citations:        { type: 'json',     string: 'reducto.field.citations' },
  startedAt:        { type: 'datetime', string: 'reducto.field.started_at' },
  completedAt:      { type: 'datetime', string: 'reducto.field.completed_at' },
  durationMs:       { type: 'integer',  string: 'reducto.field.duration_ms' },
  attemptNumber:    { type: 'integer',  string: 'reducto.field.attempt_number' },
  parentJobId:      { type: 'many2one', string: 'reducto.field.parent_job', relation: 'ReductoParseJob' },
}, {
  orderBy: ['-startedAt'],
  filters: [
    { name: 'reducto.filter.running',   domain: [['state', '=', 'running']] },
    { name: 'reducto.filter.succeeded', domain: [['state', '=', 'succeeded']] },
    { name: 'reducto.filter.failed',    domain: [['state', '=', 'failed']] },
  ],
  kanban: { groupBy: 'state', cardFields: ['code', 'mode', 'state', 'numPages', 'durationMs'] },
  formLayout: {
    tabs: [
      { name: 'reducto.tab.identity', groups: [
        { columns: 2, fields: ['code', 'state', 'mode', 'endpoint', 'documentId', 'documentTypeId', 'configId', 'credentialId'] },
      ]},
      { name: 'reducto.tab.request',  groups: [
        { columns: 2, fields: ['documentUrl', 'mimeType', 'uploadedFileSize'] },
        { columns: 1, fields: ['requestPayload'] },
      ]},
      { name: 'reducto.tab.response', groups: [
        { columns: 1, fields: ['responsePayload', 'chunks', 'extractedFields', 'citations'] },
      ]},
      { name: 'reducto.tab.cost', groups: [
        { columns: 2, fields: ['numPages', 'numSeconds', 'estimatedCostUsd', 'httpStatus', 'startedAt', 'completedAt', 'durationMs', 'attemptNumber', 'parentJobId'] },
        { columns: 1, fields: ['errorMessage'] },
      ]},
    ],
  },
})

export const allReductoViews = [
  ...credentialViews,
  ...configViews,
  ...jobViews,
]

export { allReductoViews as allViews }
