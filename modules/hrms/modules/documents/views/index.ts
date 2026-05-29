/**
 * hrms.documents views — categories, templates, the polymorphic
 * document vault, document requests (self-service checklist), and
 * the acknowledgement audit trail.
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
      id: `${id}.list`, name: id, model, type: 'list', module: 'hrms.documents', is_default: true,
      definition: {
        id: `${id}.list`, name: id, type: 'list', model,
        search: true, create: true, edit: true, delete: true,
        orderBy: opts?.orderBy ?? (cols.code ? ['code'] : cols.name ? ['name'] : ['-createdAt']),
        fields: cols, filters: opts?.filters,
        ...(opts?.listActions ? { actions: opts.listActions } : {}),
      },
    },
    {
      id: `${id}.form`, name: id, model, type: 'form', module: 'hrms.documents', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'hrms.documents', is_default: true,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 50, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

const categoryFields: FieldMap = {
  code:                     { type: 'string',   string: 'Code' },
  name:                     { type: 'string',   string: 'Name' },
  parentId:                 { type: 'many2one', string: 'Parent',     reference: 'hr_document_categories' },
  documentKind:             { type: 'enum',     string: 'Kind' },
  icon:                     { type: 'string',   string: 'Icon' },
  color:                    { type: 'color',    string: 'Color' },
  retentionMonths:          { type: 'integer',  string: 'Retention months' },
  retentionPolicy:          { type: 'text',     string: 'Retention policy' },
  requiresExpiryTracking:   { type: 'boolean',  string: 'Track expiry' },
  requiresAcknowledgement:  { type: 'boolean',  string: 'Acknowledgement' },
  requiresEsign:            { type: 'boolean',  string: 'E-sign' },
  defaultVisibility:        { type: 'enum',     string: 'Default visibility' },
  sequence:                 { type: 'integer',  string: 'Sequence' },
  isActive:                 { type: 'boolean',  string: 'Active' },
  description:              { type: 'text',     string: 'Description' },
}

const templateFields: FieldMap = {
  code:                     { type: 'string',   string: 'Code' },
  name:                     { type: 'string',   string: 'Name' },
  categoryId:               { type: 'many2one', string: 'Category',   reference: 'hr_document_categories' },
  templateKind:             { type: 'enum',     string: 'Kind' },
  appliesToContext:         { type: 'enum',     string: 'Context' },
  triggerEvent:             { type: 'string',   string: 'Trigger event' },
  autoIssue:                { type: 'boolean',  string: 'Auto-issue' },
  requiresEsign:            { type: 'boolean',  string: 'E-sign' },
  requiresAcknowledgement:  { type: 'boolean',  string: 'Acknowledgement' },
  requiresExpiry:           { type: 'boolean',  string: 'Has expiry' },
  defaultExpiryDays:        { type: 'integer',  string: 'Default expiry days' },
  language:                 { type: 'string',   string: 'Language' },
  fileUrl:                  { type: 'string',   string: 'File URL' },
  pdfUrl:                   { type: 'string',   string: 'PDF URL' },
  version:                  { type: 'integer',  string: 'Version' },
  sequence:                 { type: 'integer',  string: 'Sequence' },
  isActive:                 { type: 'boolean',  string: 'Active' },
  body:                     { type: 'text',     string: 'Body' },
  description:              { type: 'text',     string: 'Description' },
}

const documentFields: FieldMap = {
  code:                    { type: 'string',   string: 'Code' },
  name:                    { type: 'string',   string: 'Name' },
  documentType:            { type: 'enum',     string: 'Type' },
  categoryId:              { type: 'many2one', string: 'Category',    reference: 'hr_document_categories' },
  templateId:              { type: 'many2one', string: 'Template',    reference: 'hr_document_templates' },
  employeeId:              { type: 'many2one', string: 'Employee',    reference: 'hr_employees' },
  contractId:              { type: 'many2one', string: 'Contract',    reference: 'hr_employment_contracts' },
  appraisalId:             { type: 'many2one', string: 'Appraisal',   reference: 'hr_appraisals' },
  loanAgreementId:         { type: 'many2one', string: 'Loan',        reference: 'hr_loan_agreements' },
  expenseReportId:         { type: 'many2one', string: 'Expense',     reference: 'hr_expense_reports' },
  salaryRevisionId:        { type: 'many2one', string: 'Revision',    reference: 'hr_salary_revisions' },
  requestId:               { type: 'many2one', string: 'Request',     reference: 'hr_document_requests' },
  relatedTable:            { type: 'string',   string: 'Related table' },
  relatedId:               { type: 'string',   string: 'Related ID' },
  fileUrl:                 { type: 'string',   string: 'File URL' },
  fileName:                { type: 'string',   string: 'File name' },
  mimeType:                { type: 'string',   string: 'Mime type' },
  fileSizeBytes:           { type: 'integer',  string: 'Size (bytes)' },
  pageCount:               { type: 'integer',  string: 'Pages' },
  pdfUrl:                  { type: 'string',   string: 'PDF' },
  previewUrl:              { type: 'string',   string: 'Preview' },
  thumbnailUrl:            { type: 'string',   string: 'Thumbnail' },
  issueDate:               { type: 'date',     string: 'Issued' },
  effectiveDate:           { type: 'date',     string: 'Effective' },
  expiryDate:              { type: 'date',     string: 'Expires' },
  isStatutory:             { type: 'boolean',  string: 'Statutory' },
  isConfidential:          { type: 'boolean',  string: 'Confidential' },
  isSensitive:             { type: 'boolean',  string: 'Sensitive' },
  requiresAcknowledgement: { type: 'boolean',  string: 'Acknowledgement' },
  requiresEsign:           { type: 'boolean',  string: 'E-sign' },
  issuingCountry:          { type: 'string',   string: 'Issuing country' },
  issuingAuthority:        { type: 'string',   string: 'Issuing authority' },
  documentNumber:          { type: 'string',   string: 'Document #' },
  esignProvider:           { type: 'enum',     string: 'E-sign provider' },
  esignReference:          { type: 'string',   string: 'E-sign ref' },
  esignedAt:               { type: 'datetime', string: 'E-signed at', readonly: true },
  esignedByEmployeeId:     { type: 'many2one', string: 'E-signed by', reference: 'hr_employees' },
  esignAuditUrl:           { type: 'string',   string: 'E-sign audit' },
  expiryReminderDays:      { type: 'integer',  string: 'Reminder days' },
  lastReminderSentAt:      { type: 'datetime', string: 'Last reminder', readonly: true },
  reminderCount:           { type: 'integer',  string: 'Reminders',     readonly: true },
  version:                 { type: 'integer',  string: 'Version' },
  parentDocumentId:        { type: 'many2one', string: 'Parent',      reference: 'hr_documents' },
  isLatestVersion:         { type: 'boolean',  string: 'Latest?' },
  visibility:              { type: 'enum',     string: 'Visibility' },
  state:                   { type: 'enum',     string: 'Status' },
  description:             { type: 'text',     string: 'Description' },
  tags:                    { type: 'tags',     string: 'Tags' },
}

const requestFields: FieldMap = {
  code:                     { type: 'string',   string: 'Code' },
  name:                     { type: 'string',   string: 'Title' },
  context:                  { type: 'enum',     string: 'Context' },
  employeeId:               { type: 'many2one', string: 'Employee',     reference: 'hr_employees' },
  requestedByEmployeeId:    { type: 'many2one', string: 'Requested by', reference: 'hr_employees' },
  relatedTable:             { type: 'string',   string: 'Related table' },
  relatedId:                { type: 'string',   string: 'Related ID' },
  purpose:                  { type: 'text',     string: 'Purpose' },
  requiredCount:            { type: 'integer',  string: 'Required',     readonly: true },
  uploadedCount:            { type: 'integer',  string: 'Uploaded',     readonly: true },
  approvedCount:            { type: 'integer',  string: 'Approved',     readonly: true },
  rejectedCount:            { type: 'integer',  string: 'Rejected',     readonly: true },
  dueDate:                  { type: 'date',     string: 'Due' },
  remindersSent:            { type: 'integer',  string: 'Reminders',    readonly: true },
  lastReminderAt:           { type: 'datetime', string: 'Last reminder',readonly: true },
  nextReminderAt:           { type: 'datetime', string: 'Next reminder' },
  completedAt:              { type: 'datetime', string: 'Completed',    readonly: true },
  cancelledAt:              { type: 'datetime', string: 'Cancelled',    readonly: true },
  source:                   { type: 'string',   string: 'Source' },
  state:                    { type: 'enum',     string: 'Status' },
  description:              { type: 'text',     string: 'Description' },
  privateNotes:             { type: 'text',     string: 'Private notes' },
}

const ackFields: FieldMap = {
  documentId:       { type: 'many2one', string: 'Document',   reference: 'hr_documents' },
  documentVersion:  { type: 'integer',  string: 'Version' },
  employeeId:       { type: 'many2one', string: 'Employee',   reference: 'hr_employees' },
  acknowledgedAt:   { type: 'datetime', string: 'Acknowledged at', readonly: true },
  declinedAt:       { type: 'datetime', string: 'Declined at',readonly: true },
  method:           { type: 'enum',     string: 'Method' },
  typedName:        { type: 'string',   string: 'Typed name' },
  signatureUrl:     { type: 'string',   string: 'Signature URL' },
  ipAddress:        { type: 'string',   string: 'IP' },
  userAgent:        { type: 'string',   string: 'User agent' },
  comment:          { type: 'text',     string: 'Comment' },
  state:            { type: 'enum',     string: 'Status' },
}

export const allHrmsDocumentsViews = [
  ...auto('hrdoccat', 'DocumentCategory', categoryFields, {
    orderBy: ['sequence', 'code'],
    kanban: { groupBy: 'documentKind', cardFields: ['code', 'name', 'requiresExpiryTracking', 'requiresEsign'], header: 'name', subtitle: 'documentKind' },
  }),
  ...auto('hrdoctpl', 'DocumentTemplate', templateFields, {
    orderBy: ['templateKind', 'code'],
    filters: [
      { id: 'active',     name: 'Active',     domain: [['isActive', '=', true]] },
      { id: 'onboarding', name: 'Onboarding', domain: [['appliesToContext', '=', 'onboarding']] },
      { id: 'offboarding',name: 'Offboarding',domain: [['appliesToContext', '=', 'offboarding']] },
    ],
    kanban: { groupBy: 'appliesToContext', cardFields: ['name', 'templateKind', 'requiresEsign', 'autoIssue'], header: 'name', subtitle: 'templateKind' },
  }),
  ...auto('hrdoc', 'HrDocument', documentFields, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'mine',         name: 'Mine',           domain: [['employeeId', '=', '{me}']] },
      { id: 'expiring',     name: 'Expiring soon',  domain: [['expiryDate', '<=', '{today_plus_30}'], ['state', '=', 'active']] },
      { id: 'expired',      name: 'Expired',        domain: [['state', '=', 'expired']] },
      { id: 'pending_esign',name: 'Pending e-sign', domain: [['state', '=', 'pending_esign']] },
      { id: 'statutory',    name: 'Statutory',      domain: [['isStatutory', '=', true]] },
      { id: 'confidential', name: 'Confidential',   domain: [['isConfidential', '=', true]] },
    ],
    actions: ['hr_document_mark_expired', 'hr_document_revoke'],
    smartButtons: [
      { label: 'Acknowledgements', icon: 'check-circle', model: 'hr_document_acknowledgements', domain: [['documentId', '=', '{id}']] },
      { label: 'Versions',         icon: 'history',      model: 'hr_documents',                 domain: [['parentDocumentId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'documentType', cardFields: ['name', 'employeeId', 'expiryDate', 'state'], header: 'name', subtitle: 'employeeId' },
    formLayout: {
      header: [{ columns: 4, fields: ['name', 'documentType', 'employeeId', 'state'] }],
      tabs: [
        { name: 'Overview',   groups: [
          { columns: 2, fields: ['categoryId', 'templateId'] },
          { columns: 4, fields: ['issueDate', 'effectiveDate', 'expiryDate', 'expiryReminderDays'] },
          { columns: 3, fields: ['issuingCountry', 'issuingAuthority', 'documentNumber'] },
          { columns: 4, fields: ['isStatutory', 'isConfidential', 'isSensitive', 'requiresAcknowledgement'] },
        ]},
        { name: 'File',       groups: [
          { columns: 2, fields: ['fileUrl', 'pdfUrl'] },
          { columns: 3, fields: ['fileName', 'mimeType', 'fileSizeBytes'] },
          { columns: 2, fields: ['previewUrl', 'thumbnailUrl'] },
        ]},
        { name: 'E-sign',     groups: [
          { columns: 3, fields: ['esignProvider', 'esignReference', 'esignedAt'] },
          { columns: 2, fields: ['esignedByEmployeeId', 'esignAuditUrl'] },
        ]},
        { name: 'Linked to',  groups: [
          { columns: 2, fields: ['relatedTable', 'relatedId'] },
          { columns: 3, fields: ['contractId', 'appraisalId', 'loanAgreementId'] },
          { columns: 3, fields: ['expenseReportId', 'salaryRevisionId', 'requestId'] },
        ]},
        { name: 'Versioning', groups: [
          { columns: 3, fields: ['version', 'parentDocumentId', 'isLatestVersion'] },
        ]},
        { name: 'Access',     groups: [
          { columns: 2, fields: ['visibility', 'tags'] },
          { columns: 1, fields: ['description'] },
        ]},
      ],
    },
  }),
  ...auto('hrdocreq', 'DocumentRequest', requestFields, {
    orderBy: ['-createdAt'],
    filters: [
      { id: 'mine',     name: 'Mine',         domain: [['employeeId', '=', '{me}']] },
      { id: 'open',     name: 'Open',         domain: [['state', 'in', ['open', 'partially_received']]] },
      { id: 'overdue',  name: 'Overdue',      domain: [['dueDate', '<', '{today}'], ['state', '!=', 'completed']] },
      { id: 'completed',name: 'Completed',    domain: [['state', '=', 'completed']] },
    ],
    actions: ['doc_request_mark_completed', 'doc_request_remind'],
    smartButtons: [
      { label: 'Documents', icon: 'file-text', model: 'hr_documents', domain: [['requestId', '=', '{id}']] },
    ],
    kanban: { groupBy: 'state', cardFields: ['name', 'employeeId', 'context', 'uploadedCount', 'requiredCount', 'dueDate'], header: 'name', subtitle: 'employeeId' },
  }),
  ...auto('hrdocack', 'DocumentAcknowledgement', ackFields, {
    orderBy: ['-acknowledgedAt'],
    filters: [
      { id: 'mine',          name: 'Mine',          domain: [['employeeId', '=', '{me}']] },
      { id: 'pending',       name: 'Pending',       domain: [['state', '=', 'pending']] },
      { id: 'acknowledged',  name: 'Acknowledged',  domain: [['state', '=', 'acknowledged']] },
    ],
    actions: ['doc_acknowledgement_acknowledge'],
  }),
]

export { allHrmsDocumentsViews as allViews }
