/**
 * Documents views — list, form, kanban for every model. The forms are
 * tab-grouped so even DocumentType's rich schema fits a 13" laptop
 * without scrolling.
 *
 * Design choices:
 *   • DocumentType form has 5 tabs: Identity / Schema / Validation /
 *     Expiry & Request / AI & Defaults. The "Schema" tab uses a JSON
 *     editor since the field is a true jsonb DSL.
 *   • Document form has tabs: File / Type fields / Attachments /
 *     Access / History. Type-fields tab dynamically renders based on
 *     the document's DocumentType.fieldSchema — same template, infinite
 *     types.
 *   • Request form has tabs: Recipient / Checklist / Portal / Activity.
 *   • Kanban defaults: Documents grouped by processingState; Requests
 *     by state; RequestItems by state.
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
    actions?: string[]
    listActions?: string[]
    kanban?: KanbanOpts
  },
) => {
  const out: any[] = [
    {
      id: `${id}.list`, name: id, model, type: 'list', module: 'documents', is_default: true,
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
      id: `${id}.form`, name: id, model, type: 'form', module: 'documents', is_default: true,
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
      id: `${id}.kanban`, name: `${id} kanban`, model, type: 'kanban', module: 'documents', is_default: false,
      definition: {
        id: `${id}.kanban`, name: `${id} kanban`, type: 'kanban', model,
        groupBy: k.groupBy, limit: 30, fields: kanbanCols,
        card: { header: k.header ?? cardFields[0], subtitle: k.subtitle, colorField: k.colorField ?? k.groupBy, bodyFields: cardFields.filter((f) => f !== (k.header ?? cardFields[0]) && f !== k.subtitle) },
      },
    })
  }
  return out
}

// ─────────────────────────────────────────────────────────────────
// DocumentType — the dynamic taxonomy
// ─────────────────────────────────────────────────────────────────
const documentTypeFields: ViewFieldMap = {
  code:                  { type: 'string',   string: 'doc.field.code' },
  name:                  { type: 'string',   string: 'doc.field.name' },
  namePlural:            { type: 'string',   string: 'doc.field.name_plural' },
  category:              { type: 'enum',     string: 'doc.field.category' },
  parentTypeId:          { type: 'many2one', string: 'doc.field.parent_type', reference: 'doc_types' },
  icon:                  { type: 'string',   string: 'doc.field.icon' },
  color:                 { type: 'color',    string: 'doc.field.color' },
  sequence:              { type: 'integer',  string: 'doc.field.sequence' },
  description:           { type: 'text',     string: 'doc.field.description' },
  helpText:              { type: 'text',     string: 'doc.field.help_text' },
  domainHints:           { type: 'tags',     string: 'doc.field.domain_hints' },
  aliases:               { type: 'tags',     string: 'doc.field.aliases' },

  allowedMimeTypes:      { type: 'tags',     string: 'doc.field.allowed_mime_types' },
  maxFileBytes:          { type: 'integer',  string: 'doc.field.max_file_bytes' },
  minPageCount:          { type: 'integer',  string: 'doc.field.min_pages' },
  maxPageCount:          { type: 'integer',  string: 'doc.field.max_pages' },
  requireColor:          { type: 'boolean',  string: 'doc.field.require_color' },
  requireSignature:      { type: 'boolean',  string: 'doc.field.require_signature' },
  requireOriginal:       { type: 'boolean',  string: 'doc.field.require_original' },

  fieldSchema:           { type: 'json',     string: 'doc.field.field_schema',     widget: 'json_schema_editor' },
  validationRules:       { type: 'json',     string: 'doc.field.validation_rules', widget: 'json' },

  hasExpiry:             { type: 'boolean',  string: 'doc.field.has_expiry' },
  expiryFieldKey:        { type: 'string',   string: 'doc.field.expiry_field_key' },
  warnBeforeExpiryDays:  { type: 'tags',     string: 'doc.field.warn_before_expiry_days' },
  autoArchiveOnExpiry:   { type: 'boolean',  string: 'doc.field.auto_archive_on_expiry' },
  renewalCadenceMonths:  { type: 'integer',  string: 'doc.field.renewal_cadence_months' },

  extractionTemplate:    { type: 'json',     string: 'doc.field.extraction_template', widget: 'json' },
  aiAutoExtract:         { type: 'boolean',  string: 'doc.field.ai_auto_extract' },
  aiConfidenceThreshold: { type: 'decimal',  string: 'doc.field.ai_confidence_threshold' },

  defaultSensitivity:    { type: 'enum',     string: 'doc.field.default_sensitivity' },
  defaultRetentionDays:  { type: 'integer',  string: 'doc.field.default_retention_days' },
  requireLegalHoldReview:{ type: 'boolean',  string: 'doc.field.require_legal_hold_review' },
  redactionMask:         { type: 'json',     string: 'doc.field.redaction_mask', widget: 'json' },

  defaultFolderId:       { type: 'many2one', string: 'doc.field.default_folder', reference: 'doc_folders' },
  defaultAccessLevel:    { type: 'enum',     string: 'doc.field.default_access_level' },

  isRequestable:         { type: 'boolean',  string: 'doc.field.is_requestable' },
  customerInstructions:  { type: 'text',     string: 'doc.field.customer_instructions' },
  sampleFileUrl:         { type: 'string',   string: 'doc.field.sample_file_url' },
  multipleAllowed:       { type: 'boolean',  string: 'doc.field.multiple_allowed' },

  isSystem:              { type: 'boolean',  string: 'doc.field.is_system',   readonly: true },
  isActive:              { type: 'boolean',  string: 'doc.field.is_active' },
  documentCount:         { type: 'integer',  string: 'doc.field.document_count', readonly: true },
  requestCount:          { type: 'integer',  string: 'doc.field.request_count',  readonly: true },
  lastUsedAt:            { type: 'datetime', string: 'doc.field.last_used_at',    readonly: true },
}

// ─────────────────────────────────────────────────────────────────
// Document
// ─────────────────────────────────────────────────────────────────
const documentFields: ViewFieldMap = {
  name:                  { type: 'string',   string: 'doc.field.name' },
  code:                  { type: 'string',   string: 'doc.field.code' },
  typeId:                { type: 'many2one', string: 'doc.field.type',    reference: 'doc_types' },
  typeCode:              { type: 'string',   string: 'doc.field.type_code', readonly: true },
  folderId:              { type: 'many2one', string: 'doc.field.folder',  reference: 'doc_folders' },
  documentShape:         { type: 'enum',     string: 'doc.field.shape' },
  linkUrl:               { type: 'string',   string: 'doc.field.link_url' },
  noteHtml:              { type: 'html',     string: 'doc.field.note_html' },
  fileSize:              { type: 'integer',  string: 'doc.field.file_size',    readonly: true },
  mimeType:              { type: 'string',   string: 'doc.field.mime_type',    readonly: true },
  pageCount:             { type: 'integer',  string: 'doc.field.page_count',   readonly: true },
  fileExtension:         { type: 'string',   string: 'doc.field.file_ext',     readonly: true },
  versionCount:          { type: 'integer',  string: 'doc.field.version_count', readonly: true },

  language:              { type: 'string',   string: 'doc.field.language' },
  description:           { type: 'text',     string: 'doc.field.description' },
  aiSummary:             { type: 'text',     string: 'doc.field.ai_summary',  readonly: true },
  aiTags:                { type: 'tags',     string: 'doc.field.ai_tags',     readonly: true },
  aiClassification:      { type: 'string',   string: 'doc.field.ai_class',    readonly: true },
  aiClassificationConfidence: { type: 'decimal', string: 'doc.field.ai_class_conf', readonly: true },

  processingState:       { type: 'enum',     string: 'doc.field.processing_state', readonly: true },
  validationState:       { type: 'enum',     string: 'doc.field.validation_state', readonly: true },
  validationIssues:      { type: 'json',     string: 'doc.field.validation_issues', readonly: true },

  expiresAt:             { type: 'date',     string: 'doc.field.expires_at' },
  isExpired:             { type: 'boolean',  string: 'doc.field.is_expired', readonly: true },

  sourceChannel:         { type: 'enum',     string: 'doc.field.source_channel' },
  sourceUrl:             { type: 'string',   string: 'doc.field.source_url' },
  requestId:             { type: 'many2one', string: 'doc.field.request',   reference: 'doc_requests' },
  requestItemId:         { type: 'many2one', string: 'doc.field.request_item', reference: 'doc_request_items' },

  retentionUntil:        { type: 'date',     string: 'doc.field.retention_until' },
  isLegalHold:           { type: 'boolean',  string: 'doc.field.is_legal_hold' },
  legalHoldReason:       { type: 'string',   string: 'doc.field.legal_hold_reason' },

  ownerUserId:           { type: 'many2one', string: 'doc.field.owner', reference: 'users' },
  accessLevel:           { type: 'enum',     string: 'doc.field.access_level' },
  sensitivity:           { type: 'enum',     string: 'doc.field.sensitivity' },

  lockedByUserId:        { type: 'many2one', string: 'doc.field.locked_by', reference: 'users', readonly: true },
  lockedAt:              { type: 'datetime', string: 'doc.field.locked_at',   readonly: true },
  lockReason:            { type: 'string',   string: 'doc.field.lock_reason' },
  aliasOfDocumentId:     { type: 'many2one', string: 'doc.field.alias_of', reference: 'doc_documents' },

  viewCount:             { type: 'integer',  string: 'doc.field.view_count',     readonly: true },
  downloadCount:         { type: 'integer',  string: 'doc.field.download_count', readonly: true },
  lastAccessedAt:        { type: 'datetime', string: 'doc.field.last_accessed_at', readonly: true },
  tags:                  { type: 'tags',     string: 'doc.field.tags' },
}

// ─────────────────────────────────────────────────────────────────
// DocumentFolder
// ─────────────────────────────────────────────────────────────────
const folderFields: ViewFieldMap = {
  name:                  { type: 'string',   string: 'doc.field.name' },
  code:                  { type: 'string',   string: 'doc.field.code' },
  slug:                  { type: 'string',   string: 'doc.field.slug' },
  description:           { type: 'text',     string: 'doc.field.description' },
  parentId:              { type: 'many2one', string: 'doc.field.parent_folder', reference: 'doc_folders' },
  folderKind:            { type: 'enum',     string: 'doc.field.folder_kind' },
  icon:                  { type: 'string',   string: 'doc.field.icon' },
  color:                 { type: 'color',    string: 'doc.field.color' },
  sequence:              { type: 'integer',  string: 'doc.field.sequence' },
  relatedModel:          { type: 'string',   string: 'doc.field.related_model' },
  relatedRecordId:       { type: 'string',   string: 'doc.field.related_record_id' },
  defaultRetentionDays:  { type: 'integer',  string: 'doc.field.default_retention_days' },
  defaultAccessLevel:    { type: 'enum',     string: 'doc.field.default_access_level' },
  defaultDocumentTypeId: { type: 'many2one', string: 'doc.field.default_type', reference: 'doc_types' },
  documentCount:         { type: 'integer',  string: 'doc.field.document_count', readonly: true },
  subfolderCount:        { type: 'integer',  string: 'doc.field.subfolder_count', readonly: true },
  totalSizeBytes:        { type: 'integer',  string: 'doc.field.total_size_bytes', readonly: true },
  isReadOnly:            { type: 'boolean',  string: 'doc.field.is_read_only' },
  isSystem:              { type: 'boolean',  string: 'doc.field.is_system', readonly: true },
}

// ─────────────────────────────────────────────────────────────────
// DocumentVersion
// ─────────────────────────────────────────────────────────────────
const versionFields: ViewFieldMap = {
  documentId:            { type: 'many2one', string: 'doc.field.document', reference: 'doc_documents' },
  versionNumber:         { type: 'integer',  string: 'doc.field.version_number' },
  fileName:              { type: 'string',   string: 'doc.field.file_name' },
  fileSize:              { type: 'integer',  string: 'doc.field.file_size' },
  mimeType:              { type: 'string',   string: 'doc.field.mime_type' },
  fileExtension:         { type: 'string',   string: 'doc.field.file_ext' },
  sha256:                { type: 'string',   string: 'doc.field.sha256' },
  storageProvider:       { type: 'enum',     string: 'doc.field.storage_provider' },
  storagePath:           { type: 'string',   string: 'doc.field.storage_path' },
  thumbnailStatus:       { type: 'enum',     string: 'doc.field.thumbnail_status' },
  encryptionKind:        { type: 'enum',     string: 'doc.field.encryption_kind' },
  uploadedByUserId:      { type: 'many2one', string: 'doc.field.uploaded_by', reference: 'users' },
  uploadChannel:         { type: 'enum',     string: 'doc.field.upload_channel' },
  changeNote:            { type: 'string',   string: 'doc.field.change_note' },
  signedAt:              { type: 'datetime', string: 'doc.field.signed_at' },
  signatureProvider:     { type: 'string',   string: 'doc.field.signature_provider' },
  isCurrent:             { type: 'boolean',  string: 'doc.field.is_current' },
  expiresAt:             { type: 'datetime', string: 'doc.field.expires_at' },
  createdAt:             { type: 'datetime', string: 'doc.field.uploaded_at', readonly: true },
}

// ─────────────────────────────────────────────────────────────────
// DocumentAttachment (polymorphic)
// ─────────────────────────────────────────────────────────────────
const attachmentFields: ViewFieldMap = {
  documentId:            { type: 'many2one', string: 'doc.field.document', reference: 'doc_documents' },
  relatedModel:          { type: 'string',   string: 'doc.field.related_model' },
  relatedRecordId:       { type: 'string',   string: 'doc.field.related_record_id' },
  relatedRecordCode:     { type: 'string',   string: 'doc.field.related_record_code' },
  relatedRecordName:     { type: 'string',   string: 'doc.field.related_record_name' },
  relationKind:          { type: 'enum',     string: 'doc.field.relation_kind' },
  relationLabel:         { type: 'string',   string: 'doc.field.relation_label' },
  sequence:              { type: 'integer',  string: 'doc.field.sequence' },
  isPrimary:             { type: 'boolean',  string: 'doc.field.is_primary' },
  attachedByUserId:      { type: 'many2one', string: 'doc.field.attached_by', reference: 'users' },
  attachedViaModule:     { type: 'string',   string: 'doc.field.attached_via_module' },
  isVoidedAt:            { type: 'datetime', string: 'doc.field.voided_at' },
  voidReason:            { type: 'string',   string: 'doc.field.void_reason' },
  notes:                 { type: 'string',   string: 'doc.field.notes' },
}

// ─────────────────────────────────────────────────────────────────
// DocumentFieldValue (structured fields)
// ─────────────────────────────────────────────────────────────────
const fieldValueFields: ViewFieldMap = {
  documentId:            { type: 'many2one', string: 'doc.field.document', reference: 'doc_documents' },
  typeId:                { type: 'many2one', string: 'doc.field.type',     reference: 'doc_types' },
  fieldKey:              { type: 'string',   string: 'doc.field.field_key' },
  fieldLabel:            { type: 'string',   string: 'doc.field.field_label' },
  fieldGroup:            { type: 'string',   string: 'doc.field.field_group' },
  valueType:             { type: 'enum',     string: 'doc.field.value_type' },
  valueString:           { type: 'string',   string: 'doc.field.value_string' },
  valueNumber:           { type: 'decimal',  string: 'doc.field.value_number' },
  valueInteger:          { type: 'integer',  string: 'doc.field.value_integer' },
  valueBoolean:          { type: 'boolean',  string: 'doc.field.value_boolean' },
  valueDate:             { type: 'date',     string: 'doc.field.value_date' },
  valueDatetime:         { type: 'datetime', string: 'doc.field.value_datetime' },
  valueCurrencyCode:     { type: 'string',   string: 'doc.field.value_currency_code' },
  valueEnumCode:         { type: 'string',   string: 'doc.field.value_enum_code' },
  valueJson:             { type: 'json',     string: 'doc.field.value_json' },
  source:                { type: 'enum',     string: 'doc.field.source' },
  sourceModelId:         { type: 'string',   string: 'doc.field.source_model_id' },
  extractionConfidence:  { type: 'decimal',  string: 'doc.field.extraction_confidence' },
  extractedAt:           { type: 'datetime', string: 'doc.field.extracted_at' },
  isCurrent:             { type: 'boolean',  string: 'doc.field.is_current' },
  validationState:       { type: 'enum',     string: 'doc.field.validation_state' },
  validationMessage:     { type: 'string',   string: 'doc.field.validation_message' },
}

// ─────────────────────────────────────────────────────────────────
// DocumentAccessGrant
// ─────────────────────────────────────────────────────────────────
const accessGrantFields: ViewFieldMap = {
  scopeKind:             { type: 'enum',     string: 'doc.field.scope_kind' },
  documentId:            { type: 'many2one', string: 'doc.field.document', reference: 'doc_documents' },
  folderId:              { type: 'many2one', string: 'doc.field.folder',   reference: 'doc_folders' },
  requestId:             { type: 'many2one', string: 'doc.field.request',  reference: 'doc_requests' },
  typeId:                { type: 'many2one', string: 'doc.field.type',     reference: 'doc_types' },
  grantKind:             { type: 'enum',     string: 'doc.field.grant_kind' },
  granteeUserId:         { type: 'many2one', string: 'doc.field.grantee_user',    reference: 'users' },
  granteePartnerId:      { type: 'many2one', string: 'doc.field.grantee_partner', reference: 'contacts' },
  granteeEmail:          { type: 'string',   string: 'doc.field.grantee_email' },
  publicShortLink:       { type: 'string',   string: 'doc.field.short_link', readonly: true },
  publicUrl:             { type: 'string',   string: 'doc.field.public_url', readonly: true },
  canView:               { type: 'boolean',  string: 'doc.field.can_view' },
  canDownload:           { type: 'boolean',  string: 'doc.field.can_download' },
  canUpload:             { type: 'boolean',  string: 'doc.field.can_upload' },
  canComment:            { type: 'boolean',  string: 'doc.field.can_comment' },
  canReshare:            { type: 'boolean',  string: 'doc.field.can_reshare' },
  expiresAt:             { type: 'datetime', string: 'doc.field.expires_at' },
  maxViews:              { type: 'integer',  string: 'doc.field.max_views' },
  maxDownloads:          { type: 'integer',  string: 'doc.field.max_downloads' },
  requiresOtpEmail:      { type: 'boolean',  string: 'doc.field.requires_otp_email' },
  requires2fa:           { type: 'boolean',  string: 'doc.field.requires_2fa' },
  watermarkText:         { type: 'string',   string: 'doc.field.watermark_text' },
  viewCount:             { type: 'integer',  string: 'doc.field.view_count', readonly: true },
  downloadCount:         { type: 'integer',  string: 'doc.field.download_count', readonly: true },
  lastAccessedAt:        { type: 'datetime', string: 'doc.field.last_accessed_at', readonly: true },
  state:                 { type: 'enum',     string: 'doc.field.state' },
  revokedAt:             { type: 'datetime', string: 'doc.field.revoked_at' },
  revocationReason:      { type: 'string',   string: 'doc.field.revocation_reason' },
}

// ─────────────────────────────────────────────────────────────────
// DocumentRequest
// ─────────────────────────────────────────────────────────────────
const requestFields: ViewFieldMap = {
  code:                  { type: 'string',   string: 'doc.field.code' },
  name:                  { type: 'string',   string: 'doc.field.name' },
  requestKind:           { type: 'enum',     string: 'doc.field.request_kind' },
  purpose:               { type: 'string',   string: 'doc.field.purpose' },
  recipientKind:         { type: 'enum',     string: 'doc.field.recipient_kind' },
  recipientContactId:    { type: 'many2one', string: 'doc.field.recipient_contact', reference: 'contacts' },
  recipientUserId:       { type: 'many2one', string: 'doc.field.recipient_user',    reference: 'users' },
  recipientEmail:        { type: 'string',   string: 'doc.field.recipient_email' },
  recipientPhone:        { type: 'string',   string: 'doc.field.recipient_phone' },
  recipientName:         { type: 'string',   string: 'doc.field.recipient_name' },
  recipientLocale:       { type: 'string',   string: 'doc.field.recipient_locale' },
  requestedForModel:     { type: 'string',   string: 'doc.field.requested_for_model' },
  requestedForRecordId:  { type: 'string',   string: 'doc.field.requested_for_record_id' },
  requestedForRecordName:{ type: 'string',   string: 'doc.field.requested_for_record_name' },
  publicShortLink:       { type: 'string',   string: 'doc.field.short_link',  readonly: true },
  publicUrl:             { type: 'string',   string: 'doc.field.public_url',  readonly: true },
  portalEnabled:         { type: 'boolean',  string: 'doc.field.portal_enabled' },
  requiresOtp:           { type: 'boolean',  string: 'doc.field.requires_otp' },
  state:                 { type: 'enum',     string: 'doc.field.state' },
  sentAt:                { type: 'datetime', string: 'doc.field.sent_at',     readonly: true },
  firstOpenedAt:         { type: 'datetime', string: 'doc.field.first_opened_at', readonly: true },
  lastActivityAt:        { type: 'datetime', string: 'doc.field.last_activity_at', readonly: true },
  submittedAt:           { type: 'datetime', string: 'doc.field.submitted_at', readonly: true },
  reviewedAt:            { type: 'datetime', string: 'doc.field.reviewed_at',  readonly: true },
  dueAt:                 { type: 'datetime', string: 'doc.field.due_at' },
  expiresAt:             { type: 'datetime', string: 'doc.field.expires_at' },
  reminderPolicy:        { type: 'json',     string: 'doc.field.reminder_policy' },
  remindersSent:         { type: 'integer',  string: 'doc.field.reminders_sent', readonly: true },
  nextReminderAt:        { type: 'datetime', string: 'doc.field.next_reminder_at' },
  itemsTotal:            { type: 'integer',  string: 'doc.field.items_total',     readonly: true },
  itemsRequired:         { type: 'integer',  string: 'doc.field.items_required',  readonly: true },
  itemsSubmitted:        { type: 'integer',  string: 'doc.field.items_submitted', readonly: true },
  itemsAccepted:         { type: 'integer',  string: 'doc.field.items_accepted',  readonly: true },
  itemsRejected:         { type: 'integer',  string: 'doc.field.items_rejected',  readonly: true },
  progressPct:           { type: 'decimal',  string: 'doc.field.progress_pct',    readonly: true },
  targetFolderId:        { type: 'many2one', string: 'doc.field.target_folder', reference: 'doc_folders' },
  requestedByUserId:     { type: 'many2one', string: 'doc.field.requested_by',  reference: 'users' },
  assignedReviewerUserId:{ type: 'many2one', string: 'doc.field.reviewer',      reference: 'users' },
  reviewerComments:      { type: 'text',     string: 'doc.field.reviewer_comments' },
  decisionRationale:     { type: 'text',     string: 'doc.field.decision_rationale' },
  requestedViaModule:    { type: 'string',   string: 'doc.field.requested_via_module' },
  templateCode:          { type: 'string',   string: 'doc.field.template_code' },
  notifyByEmail:         { type: 'boolean',  string: 'doc.field.notify_by_email' },
  notifyBySms:           { type: 'boolean',  string: 'doc.field.notify_by_sms' },
  notifyByWhatsapp:      { type: 'boolean',  string: 'doc.field.notify_by_whatsapp' },
}

// ─────────────────────────────────────────────────────────────────
// DocumentRequestItem
// ─────────────────────────────────────────────────────────────────
const requestItemFields: ViewFieldMap = {
  requestId:             { type: 'many2one', string: 'doc.field.request', reference: 'doc_requests' },
  sequence:              { type: 'integer',  string: 'doc.field.sequence' },
  typeId:                { type: 'many2one', string: 'doc.field.type',    reference: 'doc_types' },
  typeCode:              { type: 'string',   string: 'doc.field.type_code', readonly: true },
  label:                 { type: 'string',   string: 'doc.field.label' },
  instructions:          { type: 'text',     string: 'doc.field.instructions' },
  sampleFileUrl:         { type: 'string',   string: 'doc.field.sample_file_url' },
  isRequired:            { type: 'boolean',  string: 'doc.field.is_required' },
  multipleAllowed:       { type: 'boolean',  string: 'doc.field.multiple_allowed' },
  minFiles:              { type: 'integer',  string: 'doc.field.min_files' },
  maxFiles:              { type: 'integer',  string: 'doc.field.max_files' },
  requiredFieldKeys:     { type: 'tags',     string: 'doc.field.required_field_keys' },
  extraFieldSchema:      { type: 'json',     string: 'doc.field.extra_field_schema' },
  state:                 { type: 'enum',     string: 'doc.field.state' },
  submittedAt:           { type: 'datetime', string: 'doc.field.submitted_at', readonly: true },
  acceptedAt:            { type: 'datetime', string: 'doc.field.accepted_at', readonly: true },
  rejectedAt:            { type: 'datetime', string: 'doc.field.rejected_at', readonly: true },
  rejectionReason:       { type: 'string',   string: 'doc.field.rejection_reason' },
  reviewerComment:       { type: 'text',     string: 'doc.field.reviewer_comment' },
  documentsUploadedCount:{ type: 'integer',  string: 'doc.field.documents_uploaded_count', readonly: true },
  primaryDocumentId:     { type: 'many2one', string: 'doc.field.primary_document', reference: 'doc_documents' },
  validationState:       { type: 'enum',     string: 'doc.field.validation_state', readonly: true },
}

// ═══════════════════════════════════════════════════════════════════
// View assembly
// ═══════════════════════════════════════════════════════════════════

const documentTypeViews = auto('documenttype', 'DocumentType', documentTypeFields, {
  orderBy: ['category', 'sequence', 'name'],
  filters: [
    { name: 'doc.filter.active',     domain: [['isActive', '=', true]] },
    { name: 'doc.filter.requestable', domain: [['isRequestable', '=', true]] },
    { name: 'doc.filter.has_expiry',  domain: [['hasExpiry', '=', true]] },
    { name: 'doc.filter.system',      domain: [['isSystem', '=', true]] },
  ],
  formLayout: {
    tabs: [
      { name: 'doc.tab.identity',    groups: [{ columns: 2, fields: ['code','name','namePlural','category','parentTypeId','icon','color','sequence','description','helpText','domainHints','aliases','isSystem','isActive'] }] },
      { name: 'doc.tab.constraints', groups: [{ columns: 2, fields: ['allowedMimeTypes','maxFileBytes','minPageCount','maxPageCount','requireColor','requireSignature','requireOriginal','multipleAllowed'] }] },
      { name: 'doc.tab.schema',      groups: [{ columns: 1, fields: ['fieldSchema'] }] },
      { name: 'doc.tab.validation',  groups: [{ columns: 1, fields: ['validationRules'] }] },
      { name: 'doc.tab.expiry',      groups: [{ columns: 2, fields: ['hasExpiry','expiryFieldKey','warnBeforeExpiryDays','autoArchiveOnExpiry','renewalCadenceMonths'] }] },
      { name: 'doc.tab.request',     groups: [{ columns: 2, fields: ['isRequestable','customerInstructions','sampleFileUrl'] }] },
      { name: 'doc.tab.ai',          groups: [{ columns: 1, fields: ['extractionTemplate','aiAutoExtract','aiConfidenceThreshold'] }] },
      { name: 'doc.tab.privacy',     groups: [{ columns: 2, fields: ['defaultSensitivity','defaultRetentionDays','requireLegalHoldReview','defaultFolderId','defaultAccessLevel','redactionMask'] }] },
      { name: 'doc.tab.telemetry',   groups: [{ columns: 2, fields: ['documentCount','requestCount','lastUsedAt'] }] },
    ],
  },
  smartButtons: [
    { label: 'doc.smart.documents', icon: 'file', model: 'doc_documents', domain: [['typeId', '=', '$id']] },
    { label: 'doc.smart.requests',  icon: 'inbox', model: 'doc_request_items', domain: [['typeId', '=', '$id']] },
  ],
  kanban: { groupBy: 'category', cardFields: ['name', 'code', 'category', 'documentCount', 'isRequestable'] },
})

const documentViews = auto('document', 'Document', documentFields, {
  orderBy: ['-createdAt'],
  actions: ['actionReextract', 'actionApplyTargetMappings'],
  listActions: ['actionReextract', 'actionApplyTargetMappings'],
  filters: [
    { name: 'doc.filter.mine',           domain: [['ownerUserId', '=', '$uid']] },
    { name: 'doc.filter.pending_review', domain: [['processingState', '=', 'awaiting_review']] },
    { name: 'doc.filter.failed',         domain: [['validationState', '=', 'failed']] },
    { name: 'doc.filter.expiring_soon',  domain: [['expiresAt', '<=', '$today+30d'], ['isExpired', '=', false]] },
    { name: 'doc.filter.expired',        domain: [['isExpired', '=', true]] },
    { name: 'doc.filter.legal_hold',     domain: [['isLegalHold', '=', true]] },
  ],
  formLayout: {
    tabs: [
      { name: 'doc.tab.file',         groups: [{ columns: 2, fields: ['name','code','typeId','typeCode','folderId','documentShape','linkUrl','noteHtml','language','description','fileSize','mimeType','pageCount','fileExtension','versionCount'] }] },
      { name: 'doc.tab.ai',           groups: [{ columns: 1, fields: ['aiSummary','aiClassification','aiClassificationConfidence','aiTags'] }] },
      { name: 'doc.tab.processing',   groups: [{ columns: 2, fields: ['processingState','validationState','validationIssues','expiresAt','isExpired'] }] },
      { name: 'doc.tab.access',       groups: [{ columns: 2, fields: ['ownerUserId','accessLevel','sensitivity','isLegalHold','legalHoldReason','retentionUntil'] }] },
      { name: 'doc.tab.lock',         groups: [{ columns: 2, fields: ['lockedByUserId','lockedAt','lockReason','aliasOfDocumentId'] }] },
      { name: 'doc.tab.source',       groups: [{ columns: 2, fields: ['sourceChannel','sourceUrl','requestId','requestItemId'] }] },
      { name: 'doc.tab.activity',     groups: [{ columns: 2, fields: ['viewCount','downloadCount','lastAccessedAt','tags'] }] },
    ],
  },
  smartButtons: [
    { label: 'doc.smart.versions',    icon: 'history',    model: 'doc_document_versions',     domain: [['documentId', '=', '$id']] },
    { label: 'doc.smart.attachments', icon: 'paperclip',  model: 'doc_document_attachments',  domain: [['documentId', '=', '$id']] },
    { label: 'doc.smart.fields',      icon: 'list-check', model: 'doc_document_field_values', domain: [['documentId', '=', '$id']] },
    { label: 'doc.smart.shares',      icon: 'share-2',    model: 'doc_document_access_grants', domain: [['documentId', '=', '$id']] },
    { label: 'doc.smart.proposals',   icon: 'gavel',      model: 'doc_target_proposals',      domain: [['documentId', '=', '$id']] },
  ],
  kanban: { groupBy: 'processingState', cardFields: ['name', 'typeCode', 'processingState', 'validationState', 'expiresAt'] },
})

const folderViews = auto('documentfolder', 'DocumentFolder', folderFields, {
  orderBy: ['parentId', 'sequence', 'name'],
  filters: [
    { name: 'doc.filter.system', domain: [['isSystem', '=', true]] },
  ],
  smartButtons: [
    { label: 'doc.smart.documents', icon: 'file', model: 'doc_documents', domain: [['folderId', '=', '$id']] },
  ],
  kanban: { groupBy: 'folderKind', cardFields: ['name', 'folderKind', 'documentCount', 'totalSizeBytes'] },
})

const versionViews = auto('documentversion', 'DocumentVersion', versionFields, {
  orderBy: ['documentId', '-versionNumber'],
  filters: [
    { name: 'doc.filter.current', domain: [['isCurrent', '=', true]] },
    { name: 'doc.filter.signed',  domain: [['signedAt', '!=', null]] },
  ],
})

const attachmentViews = auto('documentattachment', 'DocumentAttachment', attachmentFields, {
  orderBy: ['-createdAt'],
  filters: [
    { name: 'doc.filter.primary',   domain: [['isPrimary', '=', true]] },
    { name: 'doc.filter.not_voided', domain: [['isVoidedAt', '=', null]] },
  ],
})

const fieldValueViews = auto('documentfieldvalue', 'DocumentFieldValue', fieldValueFields, {
  orderBy: ['documentId', 'fieldGroup', 'fieldKey'],
  filters: [
    { name: 'doc.filter.current',          domain: [['isCurrent', '=', true]] },
    { name: 'doc.filter.failed_validation', domain: [['validationState', '=', 'failed']] },
    { name: 'doc.filter.ai',               domain: [['source', 'in', ['ocr', 'llm_extraction']]] },
    { name: 'doc.filter.manual',           domain: [['source', '=', 'manual_entry']] },
  ],
})

const accessGrantViews = auto('documentaccessgrant', 'DocumentAccessGrant', accessGrantFields, {
  orderBy: ['-createdAt'],
  filters: [
    { name: 'doc.filter.active',     domain: [['state', '=', 'active']] },
    { name: 'doc.filter.public_link', domain: [['grantKind', '=', 'public_link']] },
    { name: 'doc.filter.expiring_soon', domain: [['expiresAt', '<=', '$today+7d'], ['state', '=', 'active']] },
  ],
  kanban: { groupBy: 'state', cardFields: ['grantKind', 'state', 'expiresAt', 'viewCount', 'downloadCount'] },
})

const requestViews = auto('documentrequest', 'DocumentRequest', requestFields, {
  orderBy: ['-createdAt'],
  filters: [
    { name: 'doc.filter.draft',           domain: [['state', '=', 'draft']] },
    { name: 'doc.filter.sent',            domain: [['state', 'in', ['sent', 'opened', 'in_progress']]] },
    { name: 'doc.filter.awaiting_review', domain: [['state', '=', 'awaiting_review']] },
    { name: 'doc.filter.changes_requested', domain: [['state', '=', 'changes_requested']] },
    { name: 'doc.filter.overdue',         domain: [['dueAt', '<', '$now'], ['state', 'not in', ['approved', 'rejected', 'cancelled', 'archived']]] },
    { name: 'doc.filter.mine',            domain: [['requestedByUserId', '=', '$uid']] },
    { name: 'doc.filter.reviewing',       domain: [['assignedReviewerUserId', '=', '$uid'], ['state', '=', 'awaiting_review']] },
  ],
  formLayout: {
    tabs: [
      { name: 'doc.tab.identity',  groups: [{ columns: 2, fields: ['code','name','requestKind','purpose','requestedByUserId','requestedViaModule','templateCode'] }] },
      { name: 'doc.tab.recipient', groups: [{ columns: 2, fields: ['recipientKind','recipientContactId','recipientUserId','recipientEmail','recipientPhone','recipientName','recipientLocale'] }] },
      { name: 'doc.tab.target',    groups: [{ columns: 2, fields: ['requestedForModel','requestedForRecordId','requestedForRecordName','targetFolderId'] }] },
      { name: 'doc.tab.portal',    groups: [{ columns: 2, fields: ['publicShortLink','publicUrl','portalEnabled','requiresOtp','notifyByEmail','notifyBySms','notifyByWhatsapp'] }] },
      { name: 'doc.tab.timing',    groups: [{ columns: 2, fields: ['dueAt','expiresAt','reminderPolicy','remindersSent','nextReminderAt','sentAt','firstOpenedAt','lastActivityAt','submittedAt','reviewedAt'] }] },
      { name: 'doc.tab.progress',  groups: [{ columns: 2, fields: ['state','itemsTotal','itemsRequired','itemsSubmitted','itemsAccepted','itemsRejected','progressPct'] }] },
      { name: 'doc.tab.review',    groups: [{ columns: 2, fields: ['assignedReviewerUserId','reviewerComments','decisionRationale'] }] },
    ],
  },
  smartButtons: [
    { label: 'doc.smart.items',     icon: 'list-checks', model: 'doc_request_items',         domain: [['requestId', '=', '$id']] },
    { label: 'doc.smart.documents', icon: 'file',        model: 'doc_documents',             domain: [['requestId', '=', '$id']] },
    { label: 'doc.smart.shares',    icon: 'share-2',     model: 'doc_document_access_grants', domain: [['requestId', '=', '$id']] },
  ],
  kanban: { groupBy: 'state', cardFields: ['code', 'name', 'recipientName', 'state', 'progressPct', 'dueAt'] },
})

const requestItemViews = auto('documentrequestitem', 'DocumentRequestItem', requestItemFields, {
  orderBy: ['requestId', 'sequence'],
  filters: [
    { name: 'doc.filter.awaiting_upload', domain: [['state', '=', 'awaiting_upload']] },
    { name: 'doc.filter.submitted',       domain: [['state', 'in', ['submitted', 'auto_validated', 'awaiting_review']]] },
    { name: 'doc.filter.rejected',        domain: [['state', '=', 'rejected']] },
  ],
  kanban: { groupBy: 'state', cardFields: ['typeCode', 'label', 'state', 'documentsUploadedCount', 'validationState'] },
})

// ─────────────────────────────────────────────────────────────────
// DocumentTargetMapping — fieldKey → column wiring for any target model
// ─────────────────────────────────────────────────────────────────
const targetMappingViews = auto('documenttargetmapping', 'DocumentTargetMapping', {
  code:                  { type: 'string',   string: 'doc.field.code', required: true },
  name:                  { type: 'string',   string: 'doc.field.name', required: true },
  description:           { type: 'text',     string: 'doc.field.description' },
  documentTypeId:        { type: 'many2one', string: 'doc.field.type',           reference: 'doc_types', required: true },
  documentTypeCode:      { type: 'string',   string: 'doc.field.type_code',      readonly: true },
  targetModel:           { type: 'string',   string: 'doc.tm.field.target_model', required: true },
  targetLabel:           { type: 'string',   string: 'doc.tm.field.target_label' },
  mode:                  { type: 'enum',     string: 'doc.tm.field.mode',         widget: 'badge', required: true },
  trigger:               { type: 'enum',     string: 'doc.tm.field.trigger',      widget: 'badge', required: true },
  linkStrategy:          { type: 'enum',     string: 'doc.tm.field.link_strategy', widget: 'badge', required: true },
  matchColumn:           { type: 'string',   string: 'doc.tm.field.match_column' },
  matchFieldKey:         { type: 'string',   string: 'doc.tm.field.match_field_key' },
  attachmentFilter:      { type: 'json',     string: 'doc.tm.field.attachment_filter' },
  columnMap:             { type: 'json',     string: 'doc.tm.field.column_map', required: true },
  childMaps:             { type: 'json',     string: 'doc.tm.field.child_maps' },
  requireValidationPassed:{ type: 'boolean', string: 'doc.tm.field.require_validation_passed' },
  requireConfidenceMin:  { type: 'decimal',  string: 'doc.tm.field.require_confidence_min' },
  requireApproval:       { type: 'boolean',  string: 'doc.tm.field.require_approval' },
  onConflict:            { type: 'enum',     string: 'doc.tm.field.on_conflict' },
  isActive:              { type: 'boolean',  string: 'doc.field.is_active' },
  isSystem:              { type: 'boolean',  string: 'doc.field.is_system', readonly: true },
  sequence:              { type: 'integer',  string: 'doc.field.sequence' },
  ownerModuleCode:       { type: 'string',   string: 'doc.tm.field.owner_module' },
  runCount:              { type: 'integer',  string: 'doc.tm.field.run_count',     readonly: true },
  successCount:          { type: 'integer',  string: 'doc.tm.field.success_count', readonly: true },
  failureCount:          { type: 'integer',  string: 'doc.tm.field.failure_count', readonly: true },
  lastRunAt:             { type: 'datetime', string: 'doc.tm.field.last_run_at',   readonly: true },
  lastErrorMessage:      { type: 'string',   string: 'doc.tm.field.last_error',    readonly: true },
}, {
  orderBy: ['sequence', 'targetModel', 'name'],
  filters: [
    { name: 'doc.filter.active',  domain: [['isActive', '=', true]] },
    { name: 'doc.filter.system',  domain: [['isSystem', '=', true]] },
  ],
  actions: ['actionTestMapping'],
  formLayout: {
    tabs: [
      { name: 'doc.tab.identity', groups: [
        { columns: 2, fields: ['code', 'name', 'documentTypeId', 'targetModel', 'targetLabel', 'mode', 'trigger', 'sequence', 'isActive', 'ownerModuleCode'] },
        { columns: 1, fields: ['description'] },
      ]},
      { name: 'doc.tm.tab.resolution', groups: [
        { columns: 2, fields: ['linkStrategy', 'matchColumn', 'matchFieldKey'] },
        { columns: 1, fields: ['attachmentFilter'] },
      ]},
      { name: 'doc.tm.tab.columns', groups: [
        { columns: 1, fields: ['columnMap'] },
      ]},
      { name: 'doc.tm.tab.children', groups: [
        { columns: 1, fields: ['childMaps'] },
      ]},
      { name: 'doc.tm.tab.safety', groups: [
        { columns: 2, fields: ['requireValidationPassed', 'requireConfidenceMin', 'requireApproval', 'onConflict'] },
      ]},
      { name: 'doc.tm.tab.telemetry', groups: [
        { columns: 2, fields: ['runCount', 'successCount', 'failureCount', 'lastRunAt'] },
        { columns: 1, fields: ['lastErrorMessage'] },
      ]},
    ],
  },
})

// ─────────────────────────────────────────────────────────────────
// DocumentTargetProposal — staged writes awaiting approval
// ─────────────────────────────────────────────────────────────────
const targetProposalViews = auto('documenttargetproposal', 'DocumentTargetProposal', {
  code:             { type: 'string',   string: 'doc.field.code', readonly: true },
  documentId:       { type: 'many2one', string: 'doc.field.document', reference: 'doc_documents' },
  mappingId:        { type: 'many2one', string: 'doc.tm.field.mapping', reference: 'doc_target_mappings' },
  targetModel:      { type: 'string',   string: 'doc.tm.field.target_model' },
  targetRecordId:   { type: 'string',   string: 'doc.tm.field.target_record_id' },
  proposedAction:   { type: 'enum',     string: 'doc.tm.field.proposed_action', widget: 'badge' },
  payload:          { type: 'json',     string: 'doc.tm.field.payload' },
  childPayloads:    { type: 'json',     string: 'doc.tm.field.child_payloads' },
  diff:             { type: 'json',     string: 'doc.tm.field.diff' },
  state:            { type: 'enum',     string: 'doc.field.processing_state', widget: 'badge' },
  reviewedAt:       { type: 'datetime', string: 'doc.tm.field.reviewed_at' },
  reviewedByUserId: { type: 'many2one', string: 'doc.tm.field.reviewed_by', reference: 'users' },
  reviewNotes:      { type: 'text',     string: 'doc.tm.field.review_notes' },
  appliedAt:        { type: 'datetime', string: 'doc.tm.field.applied_at' },
  errorMessage:     { type: 'string',   string: 'doc.tm.field.error',     readonly: true },
}, {
  orderBy: ['-createdAt'],
  filters: [
    { name: 'doc.tm.filter.pending',  domain: [['state', '=', 'pending']] },
    { name: 'doc.tm.filter.applied',  domain: [['state', '=', 'applied']] },
    { name: 'doc.tm.filter.rejected', domain: [['state', '=', 'rejected']] },
    { name: 'doc.tm.filter.failed',   domain: [['state', '=', 'failed']] },
  ],
  actions: ['actionApply', 'actionReject'],
  listActions: ['actionApply', 'actionReject'],
  kanban: { groupBy: 'state', cardFields: ['code', 'targetModel', 'proposedAction', 'state'] },
})

// ═══════════════════════════════════════════════════════════════════
// Export
// ═══════════════════════════════════════════════════════════════════
export const allDocumentsViews = [
  ...documentTypeViews,
  ...folderViews,
  ...documentViews,
  ...versionViews,
  ...attachmentViews,
  ...fieldValueViews,
  ...accessGrantViews,
  ...requestViews,
  ...requestItemViews,
  ...targetMappingViews,
  ...targetProposalViews,
]

export { allDocumentsViews as allViews }
