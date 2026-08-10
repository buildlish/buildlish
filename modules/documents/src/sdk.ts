/**
 * Documents SDK — the one helper any module imports to attach, request,
 * search, or share documents without writing to `doc_*` tables directly.
 *
 * This is the "no new API per use case" promise made concrete:
 *
 *   import { documents } from '@buildlish/module-documents'
 *
 *   // attach a file you already have to any record:
 *   await documents.attach({
 *     documentId, relatedModel: 'hr_employees', relatedRecordId: employeeId,
 *     relationKind: 'employment_contract', attachedViaModule: 'hr'
 *   })
 *
 *   // ask a customer for documents:
 *   const req = await documents.request({
 *     recipientContactId: customerId,
 *     name: 'Vendor KYB — Acme Corp',
 *     requestKind: 'kyb',
 *     items: [
 *       { typeCode: 'trade_license' },
 *       { typeCode: 'iban_letter' },
 *       { typeCode: 'ubo_declaration' },
 *     ],
 *     requestedForModel: 'contacts',
 *     requestedForRecordId: customerId,
 *     dueInDays: 14,
 *   })
 *
 *   // list all docs of a record across any relation kind:
 *   const docs = await documents.listForRecord('contacts', customerId)
 *
 *   // mint a public share link for a document:
 *   const grant = await documents.share({
 *     documentId, grantKind: 'public_link', expiresInDays: 7,
 *     watermarkText: 'Confidential — Acme'
 *   })
 */
import { ModelRegistry, logger, eventBus } from '@buildlish/core'

// ─── Small helpers ─────────────────────────────────────────────────
const randomToken = (bytes = 24): string => {
  if (typeof crypto !== 'undefined' && (crypto as any).randomUUID) {
    return (crypto as any).randomUUID().replace(/-/g, '') + (crypto as any).randomUUID().replace(/-/g, '').slice(0, bytes - 8)
  }
  let out = ''
  const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
  for (let i = 0; i < bytes * 2; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)]
  return out
}

const shortCode = (len = 6): string => {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let s = ''
  for (let i = 0; i < len; i++) s += alphabet[Math.floor(Math.random() * alphabet.length)]
  return s
}

const baseUrl = (path: string): string => {
  const root = (process.env.PUBLIC_APP_URL || process.env.APP_URL || '').replace(/\/$/, '')
  return root ? `${root}${path}` : path
}

const requireModel = (name: string): any => {
  const m = ModelRegistry.getAllModels().get(name)
  if (!m) throw new Error(`[documents] required model '${name}' not registered — install @buildlish/module-documents`)
  return m
}

// ─── Public API surface ────────────────────────────────────────────

export interface AttachParams {
  documentId: string
  relatedModel: string
  relatedRecordId: string
  relationKind?: string
  relationLabel?: string
  isPrimary?: boolean
  attachedByUserId?: string
  attachedViaModule?: string
  relatedRecordCode?: string
  relatedRecordName?: string
  notes?: string
}

export async function attach(params: AttachParams): Promise<any> {
  const A = requireModel('doc_document_attachments')
  const row = await A.create({
    documentId: params.documentId,
    relatedModel: params.relatedModel,
    relatedRecordId: params.relatedRecordId,
    relationKind: params.relationKind || 'general',
    relationLabel: params.relationLabel,
    isPrimary: !!params.isPrimary,
    attachedByUserId: params.attachedByUserId,
    attachedViaModule: params.attachedViaModule,
    relatedRecordCode: params.relatedRecordCode,
    relatedRecordName: params.relatedRecordName,
    notes: params.notes,
  })
  eventBus.emit('documents:attached', { id: (row as any).id, ...params })

  // Best-effort: if this document already has extracted field values and
  // an active mapping targets the newly-linked model, fan out.
  try {
    const { applyTargetMappings } = await import('./targetMapping')
    await applyTargetMappings(params.documentId, { trigger: 'on_attach', targetModelHint: params.relatedModel })
  } catch {}

  return row
}

export async function detach(attachmentId: string, reason?: string): Promise<void> {
  const A = requireModel('doc_document_attachments')
  await A.update(attachmentId, { isVoidedAt: new Date(), voidReason: reason })
  eventBus.emit('documents:detached', { attachmentId, reason })
}

export async function listForRecord(
  relatedModel: string,
  relatedRecordId: string,
  opts?: { relationKind?: string; includeVoided?: boolean },
): Promise<any[]> {
  const A = requireModel('doc_document_attachments')
  const where: any = { relatedModel, relatedRecordId }
  if (opts?.relationKind) where.relationKind = opts.relationKind
  const rows = await A.findAll({ where })
  return opts?.includeVoided ? rows : rows.filter((r: any) => !r.isVoidedAt)
}

export async function getPrimary(
  relatedModel: string,
  relatedRecordId: string,
  relationKind?: string,
): Promise<any | null> {
  const A = requireModel('doc_document_attachments')
  const where: any = { relatedModel, relatedRecordId, isPrimary: true }
  if (relationKind) where.relationKind = relationKind
  const rows = await A.findAll({ where, limit: 1 })
  return rows[0] || null
}

// ─── DocumentType lookups ──────────────────────────────────────────

export interface TypeFilter {
  category?: string
  isRequestable?: boolean
  domainHint?: string
  activeOnly?: boolean
}

export async function findTypes(filter?: TypeFilter): Promise<any[]> {
  const T = requireModel('doc_types')
  const where: any = {}
  if (filter?.category) where.category = filter.category
  if (filter?.isRequestable !== undefined) where.isRequestable = filter.isRequestable
  if (filter?.activeOnly !== false) where.isActive = true
  const rows: any[] = await T.findAll({ where, orderBy: ['category', 'sequence'] })
  if (!filter?.domainHint) return rows
  return rows.filter((r: any) => Array.isArray(r.domainHints) && r.domainHints.includes(filter.domainHint))
}

export async function getTypeByCode(code: string): Promise<any | null> {
  const T = requireModel('doc_types')
  const rows: any[] = await T.findAll({ where: { code }, limit: 1 })
  return rows[0] || null
}

// ─── Request flow ──────────────────────────────────────────────────

export interface RequestItemInput {
  typeId?: string
  typeCode?: string
  label?: string
  instructions?: string
  isRequired?: boolean
  multipleAllowed?: boolean
  minFiles?: number
  maxFiles?: number
  requiredFieldKeys?: string[]
}

export interface RequestInput {
  name: string
  description?: string
  purpose?: string
  requestKind?: string

  recipientKind?: 'contact' | 'user' | 'employee' | 'partner' | 'anonymous_email'
  recipientContactId?: string
  recipientUserId?: string
  recipientEmail?: string
  recipientPhone?: string
  recipientName?: string
  recipientLocale?: string

  requestedForModel?: string
  requestedForRecordId?: string
  requestedForRecordName?: string

  dueInDays?: number
  dueAt?: Date
  expiresInDays?: number

  reminderSchedule?: number[]
  maxReminders?: number

  targetFolderId?: string
  assignedReviewerUserId?: string
  requestedByUserId?: string
  requestedViaModule?: string
  templateCode?: string
  portalEnabled?: boolean
  requiresOtp?: boolean
  notifyByEmail?: boolean
  notifyBySms?: boolean
  notifyByWhatsapp?: boolean

  items: RequestItemInput[]
}

export interface CreatedRequest {
  request: any
  items: any[]
  publicUrl: string
}

export async function request(input: RequestInput): Promise<CreatedRequest> {
  if (!input.items || input.items.length === 0) {
    throw new Error('[documents.request] at least one item required')
  }
  const R = requireModel('doc_requests')
  const I = requireModel('doc_request_items')

  // Resolve typeId for each item, accepting either typeId or typeCode
  const resolved: Array<RequestItemInput & { typeId?: string; typeCode?: string }> = []
  for (const item of input.items) {
    let typeId = item.typeId
    let typeCode = item.typeCode
    if (!typeId && typeCode) {
      const t = await getTypeByCode(typeCode)
      if (!t) throw new Error(`[documents.request] DocumentType not found: ${typeCode}`)
      typeId = t.id
      typeCode = t.code
    } else if (typeId && !typeCode) {
      const T = requireModel('doc_types')
      const t = (await T.findAll({ where: { id: typeId }, limit: 1 }))[0]
      if (!t) throw new Error(`[documents.request] DocumentType not found: ${typeId}`)
      typeCode = t.code
    }
    resolved.push({ ...item, typeId, typeCode })
  }

  // Mint code + token
  const yyyy = new Date().getFullYear()
  const code = `DREQ-${yyyy}-${shortCode(6)}`
  const publicToken = randomToken(24)
  const publicShortLink = `/r/${shortCode(6)}`
  const publicUrl = baseUrl(`/r/${publicToken}`)

  // Timing
  const now = new Date()
  const dueAt = input.dueAt ?? (input.dueInDays ? new Date(now.getTime() + input.dueInDays * 86400000) : undefined)
  const expiresAt = input.expiresInDays ? new Date(now.getTime() + input.expiresInDays * 86400000) : undefined
  const reminderPolicy = (input.reminderSchedule || input.maxReminders) ? {
    schedule: input.reminderSchedule || [3, 7, 14],
    maxReminders: input.maxReminders ?? 3,
  } : undefined

  const itemsRequired = resolved.filter((i) => i.isRequired !== false).length

  const reqRow = await R.create({
    code,
    name: input.name,
    description: input.description,
    purpose: input.purpose,
    requestKind: input.requestKind || 'onboarding',

    recipientKind: input.recipientKind || (input.recipientContactId ? 'contact' : input.recipientEmail ? 'anonymous_email' : 'user'),
    recipientContactId: input.recipientContactId,
    recipientUserId: input.recipientUserId,
    recipientEmail: input.recipientEmail,
    recipientPhone: input.recipientPhone,
    recipientName: input.recipientName,
    recipientLocale: input.recipientLocale,

    requestedForModel: input.requestedForModel,
    requestedForRecordId: input.requestedForRecordId,
    requestedForRecordName: input.requestedForRecordName,

    publicToken, publicShortLink, publicUrl,
    portalEnabled: input.portalEnabled ?? true,
    requiresOtp: !!input.requiresOtp,

    state: 'draft',
    dueAt, expiresAt,
    reminderPolicy,

    itemsTotal: resolved.length,
    itemsRequired,

    targetFolderId: input.targetFolderId,
    assignedReviewerUserId: input.assignedReviewerUserId,
    requestedByUserId: input.requestedByUserId,
    requestedViaModule: input.requestedViaModule,
    templateCode: input.templateCode,

    notifyByEmail: input.notifyByEmail ?? true,
    notifyBySms: !!input.notifyBySms,
    notifyByWhatsapp: !!input.notifyByWhatsapp,
  }) as any

  // Items
  const createdItems: any[] = []
  let seq = 1
  for (const item of resolved) {
    const row = await I.create({
      requestId: reqRow.id,
      sequence: seq++,
      typeId: item.typeId,
      typeCode: item.typeCode,
      label: item.label,
      instructions: item.instructions,
      isRequired: item.isRequired !== false,
      multipleAllowed: !!item.multipleAllowed,
      minFiles: item.minFiles ?? 1,
      maxFiles: item.maxFiles,
      requiredFieldKeys: item.requiredFieldKeys,
      state: 'awaiting_upload',
    })
    createdItems.push(row)
  }

  eventBus.emit('documents:request_created', { requestId: reqRow.id, code, recipientEmail: input.recipientEmail })

  return { request: reqRow, items: createdItems, publicUrl }
}

export async function sendRequest(requestId: string): Promise<any> {
  const R = requireModel('doc_requests')
  const row: any = (await R.findAll({ where: { id: requestId }, limit: 1 }))[0]
  if (!row) throw new Error(`[documents.sendRequest] request ${requestId} not found`)
  if (!['draft', 'ready_to_send'].includes(row.state)) {
    throw new Error(`[documents.sendRequest] request is ${row.state}, must be draft or ready_to_send`)
  }
  await R.update(requestId, { state: 'sent', sentAt: new Date() })
  eventBus.emit('documents:request_sent', { requestId, recipientEmail: row.recipientEmail })
  return row
}

// ─── Sharing ───────────────────────────────────────────────────────

export interface ShareParams {
  documentId?: string
  folderId?: string
  requestId?: string
  typeId?: string
  grantKind: 'public_link' | 'specific_user' | 'specific_partner' | 'specific_email' | 'role' | 'company' | 'partner_portal'
  granteeUserId?: string
  granteePartnerId?: string
  granteeEmail?: string
  granteeRoleId?: string

  canView?: boolean
  canDownload?: boolean
  canUpload?: boolean
  canComment?: boolean
  canReshare?: boolean

  expiresAt?: Date
  expiresInDays?: number
  maxViews?: number
  maxDownloads?: number
  passwordHash?: string
  requiresOtpEmail?: boolean
  requires2fa?: boolean
  watermarkText?: string
  allowedDomains?: string[]
  allowedIpCidrs?: string[]
  createdByUserId?: string
}

export async function share(params: ShareParams): Promise<any> {
  const G = requireModel('doc_document_access_grants')
  const scopeKind = params.documentId ? 'document' : params.folderId ? 'folder' : params.requestId ? 'request' : 'type_all_docs'
  const publicToken = params.grantKind === 'public_link' ? randomToken(24) : undefined
  const publicShortLink = params.grantKind === 'public_link' ? `/d/${shortCode(6)}` : undefined
  const publicUrl = publicToken ? baseUrl(`/d/${publicToken}`) : undefined
  const expiresAt = params.expiresAt
    ?? (params.expiresInDays ? new Date(Date.now() + params.expiresInDays * 86400000) : undefined)

  const row = await G.create({
    scopeKind,
    documentId: params.documentId,
    folderId: params.folderId,
    requestId: params.requestId,
    typeId: params.typeId,
    grantKind: params.grantKind,
    granteeUserId: params.granteeUserId,
    granteePartnerId: params.granteePartnerId,
    granteeEmail: params.granteeEmail,
    granteeRoleId: params.granteeRoleId,
    publicToken, publicShortLink, publicUrl,
    canView: params.canView ?? true,
    canDownload: params.canDownload ?? true,
    canUpload: params.canUpload ?? false,
    canComment: params.canComment ?? false,
    canReshare: params.canReshare ?? false,
    expiresAt,
    maxViews: params.maxViews,
    maxDownloads: params.maxDownloads,
    passwordHash: params.passwordHash,
    requiresOtpEmail: !!params.requiresOtpEmail,
    requires2fa: !!params.requires2fa,
    watermarkText: params.watermarkText,
    allowedDomains: params.allowedDomains,
    allowedIpCidrs: params.allowedIpCidrs,
    state: 'active',
    createdByUserId: params.createdByUserId,
  }) as any

  eventBus.emit('documents:shared', { grantId: row.id, documentId: params.documentId, grantKind: params.grantKind })
  return row
}

export async function revokeShare(grantId: string, reason?: string, revokedByUserId?: string): Promise<void> {
  const G = requireModel('doc_document_access_grants')
  await G.update(grantId, { state: 'revoked', revokedAt: new Date(), revokedByUserId, revocationReason: reason })
  eventBus.emit('documents:share_revoked', { grantId, reason })
}

// ─── Structured fields (DocumentFieldValue helpers) ────────────────

export interface FieldWrite {
  fieldKey: string
  fieldLabel?: string
  valueType?: 'string' | 'number' | 'integer' | 'decimal' | 'boolean' | 'date' | 'datetime' | 'currency_amount' | 'enum' | 'json' | 'reference'
  value: any
  valueCurrencyCode?: string
  source?: 'ocr' | 'llm_extraction' | 'manual_entry' | 'request_portal' | 'rule_derived' | 'imported' | 'corrected'
  sourceModelId?: string
  extractionConfidence?: number
}

const typeOf = (v: any): FieldWrite['valueType'] => {
  if (v instanceof Date) return 'datetime'
  if (typeof v === 'boolean') return 'boolean'
  if (typeof v === 'number') return Number.isInteger(v) ? 'integer' : 'decimal'
  if (Array.isArray(v) || (v && typeof v === 'object')) return 'json'
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return 'date'
  return 'string'
}

export async function writeFieldValues(documentId: string, typeId: string | null, writes: FieldWrite[]): Promise<any[]> {
  const F = requireModel('doc_document_field_values')
  const out: any[] = []
  for (const w of writes) {
    const vtype = w.valueType || typeOf(w.value)
    const row: any = {
      documentId, typeId,
      fieldKey: w.fieldKey,
      fieldLabel: w.fieldLabel,
      valueType: vtype,
      source: w.source || 'manual_entry',
      sourceModelId: w.sourceModelId,
      extractionConfidence: w.extractionConfidence,
      extractedAt: w.source && w.source !== 'manual_entry' ? new Date() : undefined,
      isCurrent: true,
      validationState: 'not_validated',
    }
    switch (vtype) {
      case 'string':   row.valueString   = String(w.value); break
      case 'number':   row.valueNumber   = w.value; break
      case 'decimal':  row.valueNumber   = w.value; break
      case 'integer':  row.valueInteger  = w.value; break
      case 'boolean':  row.valueBoolean  = !!w.value; break
      case 'date':     row.valueDate     = w.value; break
      case 'datetime': row.valueDatetime = w.value instanceof Date ? w.value : new Date(w.value); break
      case 'currency_amount':
        row.valueNumber = w.value
        row.valueCurrencyCode = w.valueCurrencyCode
        break
      case 'enum':     row.valueEnumCode = w.value; break
      case 'json':     row.valueJson     = w.value; break
    }
    out.push(await F.create(row))
  }
  return out
}

export async function readFieldValues(documentId: string, opts?: { currentOnly?: boolean }): Promise<Record<string, any>> {
  const F = requireModel('doc_document_field_values')
  const rows: any[] = await F.findAll({ where: opts?.currentOnly !== false ? { documentId, isCurrent: true } : { documentId } })
  const out: Record<string, any> = {}
  for (const r of rows) {
    let v: any
    switch (r.valueType) {
      case 'string':   v = r.valueString; break
      case 'number':
      case 'decimal':  v = Number(r.valueNumber); break
      case 'integer':  v = Number(r.valueInteger); break
      case 'boolean':  v = !!r.valueBoolean; break
      case 'date':     v = r.valueDate; break
      case 'datetime': v = r.valueDatetime; break
      case 'currency_amount': v = { amount: Number(r.valueNumber), currency: r.valueCurrencyCode }; break
      case 'enum':     v = r.valueEnumCode; break
      case 'json':     v = r.valueJson; break
      default:         v = r.valueString
    }
    out[r.fieldKey] = v
  }
  return out
}

// ─── Promote a base.Attachment → managed Document ───────────────────
/**
 * Wrap an existing `attachments` row (the base file primitive used by
 * any module — avatar, snapshot, raw upload) as a managed Document.
 *
 *   const { documentId } = await documents.promoteAttachment(attId, {
 *     typeCode: 'invoice_pdf',
 *     // optional explicit relation: defaults to the attachment's
 *     // own resModel/resId so the doc auto-attaches to the same record.
 *   })
 *
 * After this call the document is in `processingState='pending'` and
 * the standard extraction worker will pick it up; the target-mapping
 * runner then fans values into acc_invoices / hr_employees / etc.
 *
 * Storage is NOT copied — DocumentVersion points at the same `storePath`
 * / `url` as the source attachment. For `storageType='db'` bytes the
 * version row carries `storageProvider='data_uri'` and a `storagePath`
 * that resolves to the original attachment for retrieval.
 */
export interface PromoteAttachmentParams {
  typeCode?: string
  typeId?: string
  relatedModel?: string                                                          // override the attachment's resModel
  relatedRecordId?: string                                                       // override the attachment's resId
  relationKind?: string
  isPrimary?: boolean
  folderId?: string
  ownerUserId?: string
  enqueueExtraction?: boolean                                                    // default true
}

export interface PromoteAttachmentResult {
  documentId: string
  documentVersionId: string
  attachmentLinkId?: string
}

export async function promoteAttachment(attachmentId: string, params: PromoteAttachmentParams = {}): Promise<PromoteAttachmentResult> {
  const A = requireModel('attachments')                                          // base.Attachment
  const att: any = (await A.findAll({ where: { id: attachmentId }, limit: 1 }))[0]
  if (!att) throw new Error(`[documents.promoteAttachment] attachment ${attachmentId} not found`)

  // Resolve the DocumentType (typeId wins; fall back to typeCode)
  let typeId = params.typeId
  let typeCode = params.typeCode
  if (!typeId && typeCode) {
    const t = await getTypeByCode(typeCode)
    if (!t) throw new Error(`[documents.promoteAttachment] DocumentType '${typeCode}' not found`)
    typeId = t.id
    typeCode = t.code
  }

  const Doc = requireModel('doc_documents')
  const V = requireModel('doc_document_versions')

  // Figure out the storage provider from the source attachment
  const storageProvider =
    att.storageType === 's3' ? 's3' :
    att.storageType === 'local' ? 'local_fs' :
    'data_uri'                                                                   // db-stored bytes — DocumentVersion path = attachments://<id>
  const storagePath =
    att.storageType === 'db' ? `attachments://${att.id}` :
    (att.storePath || att.url || `attachments://${att.id}`)

  // Create the Document first (version FK resolves after we know the id)
  const doc: any = await Doc.create({
    name: att.name || att.fileName || `Document ${att.id.slice(0, 8)}`,
    typeId,
    typeCode,
    documentShape: 'file',
    folderId: params.folderId,
    fileSize: att.fileSize,
    mimeType: att.mimeType,
    fileExtension: (att.fileName || '').split('.').pop()?.toLowerCase().slice(0, 20),
    processingState: params.enqueueExtraction === false ? 'ready' : 'pending',
    sourceChannel: 'imported',
    sourceUrl: att.url,
    ownerUserId: params.ownerUserId,
  })

  const ver: any = await V.create({
    documentId: doc.id,
    versionNumber: 1,
    storageProvider,
    storagePath,
    storageBucket: undefined,
    fileName: att.fileName,
    fileSize: att.fileSize ?? 0,
    mimeType: att.mimeType,
    sha256: att.checksum,
    uploadChannel: 'api',
    isCurrent: true,
    changeNote: `Promoted from attachments.${att.id}`,
  })

  await Doc.update(doc.id, { currentVersionId: ver.id })

  // Auto-attach to the source record (or to the override) so the
  // target-mapping engine has a target to write into.
  let attachmentLinkId: string | undefined
  const relatedModel = params.relatedModel ?? att.resModel
  const relatedRecordId = params.relatedRecordId ?? att.resId
  if (relatedModel && relatedRecordId) {
    const link = await attach({
      documentId: doc.id,
      relatedModel,
      relatedRecordId,
      relationKind: params.relationKind || 'general',
      isPrimary: !!params.isPrimary,
      attachedViaModule: 'documents',
    })
    attachmentLinkId = (link as any)?.id
  }

  eventBus.emit('documents:promoted_from_attachment', { documentId: doc.id, attachmentId, typeCode, relatedModel, relatedRecordId })
  return { documentId: doc.id, documentVersionId: ver.id, attachmentLinkId }
}

// ─── Target-mapping façade ──────────────────────────────────────────
// Re-exposed via the SDK so consumers don't import the runner directly.

export async function applyTargetMappings(documentId: string, opts?: { trigger?: 'on_extraction' | 'on_attach' | 'manual' | 'on_validation_passed'; targetModelHint?: string }) {
  const { applyTargetMappings: run } = await import('./targetMapping')
  return run(documentId, opts)
}

export async function applyTargetProposal(proposalId: string, reviewedByUserId?: string, notes?: string) {
  const { applyProposal } = await import('./targetMapping')
  return applyProposal(proposalId, reviewedByUserId, notes)
}

export async function rejectTargetProposal(proposalId: string, reviewedByUserId?: string, notes?: string) {
  const { rejectProposal } = await import('./targetMapping')
  return rejectProposal(proposalId, reviewedByUserId, notes)
}

// ─── Default export ────────────────────────────────────────────────
export const documents = {
  attach,
  detach,
  listForRecord,
  getPrimary,
  findTypes,
  getTypeByCode,
  request,
  sendRequest,
  share,
  revokeShare,
  writeFieldValues,
  readFieldValues,
  promoteAttachment,
  applyTargetMappings,
  applyTargetProposal,
  rejectTargetProposal,
}

export default documents
