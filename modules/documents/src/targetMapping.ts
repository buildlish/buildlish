/**
 * Target mapping runner — promotes extracted Document field values into
 * rows on any target table declared by DocumentTargetMapping.
 *
 * Wired to fire from three places:
 *   1. extraction.ts — after `documents:extraction_completed` (trigger='on_extraction')
 *   2. sdk.ts attach() — after `documents:attached` (trigger='on_attach')
 *   3. SDK call `documents.applyTargetMappings(documentId)` (trigger='manual')
 *
 * The runner never throws back to its caller — extraction succeeded; the
 * mapping step is best-effort and logs failures into the mapping row's
 * `lastErrorMessage` plus emits `documents:target_failed`. That keeps a
 * broken mapping from regressing the upstream parse.
 */
import { ModelRegistry, logger, eventBus } from '@buildlish/core'
import { readFieldValues } from './sdk'

/**
 * Re-read field values with their per-field confidence so the runner
 * can enforce `requireConfidenceMin`. Falls back to `readFieldValues()`
 * (which strips confidence) when the field-values model isn't
 * registered — never throws.
 */
async function readFieldValuesWithConfidence(documentId: string): Promise<{ values: Record<string, any>; confidence: Record<string, number | null> }> {
  const F = ModelRegistry.get('doc_document_field_values')
  if (!F) {
    const values = await readFieldValues(documentId).catch(() => ({} as Record<string, any>))
    return { values, confidence: {} }
  }
  const rows: any[] = await F.findAll({ where: { documentId, isCurrent: true } } as any).catch(() => [])
  const values: Record<string, any> = {}
  const confidence: Record<string, number | null> = {}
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
    values[r.fieldKey] = v
    confidence[r.fieldKey] = r.extractionConfidence != null ? Number(r.extractionConfidence) : null
  }
  return { values, confidence }
}

export interface ApplyResult {
  mappingsConsidered: number
  applied: number
  staged: number
  skipped: number
  failed: number
  details: Array<{ mappingCode: string; outcome: 'applied' | 'staged' | 'skipped' | 'failed'; targetRecordId?: string; reason?: string }>
}

export type Trigger = 'on_extraction' | 'on_attach' | 'manual' | 'on_validation_passed'

export async function applyTargetMappings(documentId: string, opts?: { trigger?: Trigger; targetModelHint?: string }): Promise<ApplyResult> {
  const trigger: Trigger = opts?.trigger ?? 'manual'
  const out: ApplyResult = { mappingsConsidered: 0, applied: 0, staged: 0, skipped: 0, failed: 0, details: [] }

  const D = ModelRegistry.get('doc_documents')
  const M = ModelRegistry.get('doc_target_mappings')
  if (!D || !M) {
    logger.warn('[documents.targetMapping] core models not registered')
    return out
  }

  const doc: any = (await D.findAll({ where: { id: documentId }, limit: 1 } as any))[0]
  if (!doc) return out
  if (!doc.typeId) return out

  // Pull all candidate mappings for this DocumentType + trigger
  const where: any = { documentTypeId: doc.typeId, isActive: true, trigger }
  if (opts?.targetModelHint) where.targetModel = opts.targetModelHint
  const mappings: any[] = await M.findAll({ where } as any).catch(() => [])
  out.mappingsConsidered = mappings.length
  if (mappings.length === 0) return out

  // Read field values + confidence once; reused across every mapping
  const { values: fields, confidence } = await readFieldValuesWithConfidence(documentId)

  for (const m of mappings) {
    try {
      // Apply per-mapping confidence floor: drop low-confidence fields
      // BEFORE payload assembly so they get treated as "missing" and
      // `required` semantics + `default` fallbacks behave naturally.
      const min = m.requireConfidenceMin != null ? Number(m.requireConfidenceMin) : null
      const fieldsForMapping = min != null ? filterByConfidence(fields, confidence, min) : fields
      const detail = await runOneMapping(doc, m, fieldsForMapping)
      out.details.push({ mappingCode: m.code, ...detail })
      if (detail.outcome === 'applied') out.applied++
      else if (detail.outcome === 'staged') out.staged++
      else if (detail.outcome === 'skipped') out.skipped++
      else out.failed++

      await M.update(m.id, {
        runCount: (m.runCount || 0) + 1,
        successCount: (m.successCount || 0) + (detail.outcome === 'applied' || detail.outcome === 'staged' ? 1 : 0),
        failureCount: (m.failureCount || 0) + (detail.outcome === 'failed' ? 1 : 0),
        lastRunAt: new Date().toISOString(),
        ...(detail.outcome === 'failed' ? { lastErrorMessage: (detail.reason || '').slice(0, 1000) } : {}),
      }).catch(() => {})
    } catch (err: any) {
      out.failed++
      out.details.push({ mappingCode: m.code, outcome: 'failed', reason: err?.message })
      logger.error(`[documents.targetMapping] ${m.code} failed`, err)
      eventBus.emit('documents:target_failed', { documentId, mappingId: m.id, error: err?.message })
    }
  }

  eventBus.emit('documents:target_applied', { documentId, ...out })
  return out
}

// ─── Per-mapping execution ──────────────────────────────────────────

async function runOneMapping(
  doc: any,
  mapping: any,
  fields: Record<string, any>,
): Promise<{ outcome: 'applied' | 'staged' | 'skipped' | 'failed'; targetRecordId?: string; reason?: string }> {
  // 1. Gate on validation state
  if (mapping.requireValidationPassed) {
    const ok = doc.validationState === 'passed' || doc.validationState === 'not_required' || doc.validationState === 'waived'
    if (!ok) return { outcome: 'skipped', reason: `validation state ${doc.validationState}` }
  }

  // 2. Build the target payload from columnMap
  const payload = buildPayload(mapping.columnMap, fields)
  const missingRequired = (mapping.columnMap as any[]).filter((c) => c.required && (payload[c.targetColumn] === undefined || payload[c.targetColumn] === null))
  if (missingRequired.length > 0) {
    return { outcome: 'skipped', reason: `missing required fields: ${missingRequired.map((c) => c.fieldKey || c.targetColumn).join(', ')}` }
  }

  // 3. Resolve target record
  const Target = ModelRegistry.get(mapping.targetModel)
  if (!Target) return { outcome: 'failed', reason: `target model '${mapping.targetModel}' not registered` }

  const resolved = await resolveTargetRecord(doc, mapping, fields, Target)
  if (resolved.error) return { outcome: 'failed', reason: resolved.error }

  // 4. Decide create vs update
  const action: 'create' | 'update' | null = decideAction(mapping.mode, resolved.recordId)
  if (action === null) return { outcome: 'skipped', reason: `mode=${mapping.mode} and no record matched` }

  // 5. Build child payloads (line items, transactions, …)
  const childPayloads = buildChildPayloads(mapping.childMaps, fields)

  // 6. Staging path
  const goStaging = !!mapping.requireApproval || mapping.mode === 'staging'
  if (goStaging) {
    await stageProposal(doc, mapping, action, resolved.recordId, payload, childPayloads, Target)
    return { outcome: 'staged', targetRecordId: resolved.recordId }
  }

  // 7. Direct write — respect onConflict
  if (action === 'update' && resolved.existing) {
    const finalPayload = applyOnConflict(payload, resolved.existing, mapping.onConflict || 'skip_if_set')
    if (Object.keys(finalPayload).length === 0 && (childPayloads?.length ?? 0) === 0) {
      return { outcome: 'skipped', reason: 'all columns already set; nothing to write' }
    }
    await Target.update(resolved.recordId, finalPayload)
    await writeChildren(resolved.recordId!, childPayloads)
    eventBus.emit('documents:target_record_updated', { documentId: doc.id, mappingId: mapping.id, targetModel: mapping.targetModel, targetRecordId: resolved.recordId })
    return { outcome: 'applied', targetRecordId: resolved.recordId }
  }
  // create
  const created: any = await Target.create(payload)
  const newId = created?.id
  await writeChildren(newId, childPayloads)
  eventBus.emit('documents:target_record_created', { documentId: doc.id, mappingId: mapping.id, targetModel: mapping.targetModel, targetRecordId: newId })

  // Auto-attach the document to the freshly created record so downstream
  // queries can find the source file.
  if (newId) {
    const A = ModelRegistry.get('doc_document_attachments')
    if (A) {
      await A.create({
        documentId: doc.id,
        relatedModel: mapping.targetModel,
        relatedRecordId: newId,
        relationKind: 'supporting_evidence',
        relationLabel: `Created via mapping ${mapping.code}`,
        attachedViaModule: 'documents',
      }).catch(() => {})
    }
  }
  return { outcome: 'applied', targetRecordId: newId }
}

// ─── Target record resolution ──────────────────────────────────────

async function resolveTargetRecord(
  doc: any,
  mapping: any,
  fields: Record<string, any>,
  Target: any,
): Promise<{ recordId?: string; existing?: any; error?: string }> {
  switch (mapping.linkStrategy) {
    case 'always_new':
      return {}
    case 'attachment': {
      const A = ModelRegistry.get('doc_document_attachments')
      if (!A) return { error: 'doc_document_attachments not registered' }
      const filter: any = mapping.attachmentFilter || {}
      const where: any = {
        documentId: doc.id,
        relatedModel: mapping.targetModel,
      }
      if (filter.relationKind) where.relationKind = filter.relationKind
      const rows: any[] = await A.findAll({ where } as any).catch(() => [])
      const live = rows.filter((r: any) => !r.isVoidedAt)
      const pick = (filter.preferPrimary ? live.find((r: any) => r.isPrimary) : null) || live[0]
      if (!pick) return {}                                                       // none yet — fall to create or skip
      const existing = await Target.findById(pick.relatedRecordId).catch(() => null)
      return existing ? { recordId: pick.relatedRecordId, existing } : { recordId: pick.relatedRecordId }
    }
    case 'field_match': {
      if (!mapping.matchColumn || !mapping.matchFieldKey) return { error: 'matchColumn + matchFieldKey required for field_match' }
      const v = fields[mapping.matchFieldKey]
      if (v === undefined || v === null || v === '') return {}
      const rows: any[] = await Target.findAll({ where: { [mapping.matchColumn]: v }, limit: 1 } as any).catch(() => [])
      return rows[0] ? { recordId: rows[0].id, existing: rows[0] } : {}
    }
    case 'parent_record': {
      // Walk the attachment chain: find an attachment to ANY model, then
      // assume the target row already exists with id = that record id.
      const A = ModelRegistry.get('doc_document_attachments')
      if (!A) return { error: 'doc_document_attachments not registered' }
      const rows: any[] = await A.findAll({ where: { documentId: doc.id }, limit: 1 } as any).catch(() => [])
      const pick = rows[0]
      if (!pick) return {}
      const existing = await Target.findById(pick.relatedRecordId).catch(() => null)
      return existing ? { recordId: pick.relatedRecordId, existing } : {}
    }
    default:
      return { error: `unknown linkStrategy ${mapping.linkStrategy}` }
  }
}

function decideAction(mode: string, recordId?: string): 'create' | 'update' | null {
  switch (mode) {
    case 'update':            return recordId ? 'update' : null
    case 'create':            return 'create'
    case 'create_or_update':  return recordId ? 'update' : 'create'
    case 'staging':           return recordId ? 'update' : 'create'
    default:                  return null
  }
}

// ─── Payload assembly ──────────────────────────────────────────────

/**
 * Drop entries whose per-field confidence is below the mapping's floor.
 * Fields with no confidence (manual entry, plain parse output) are kept
 * — only OCR/LLM fields carry confidences worth gating on.
 */
function filterByConfidence(fields: Record<string, any>, confidence: Record<string, number | null>, min: number): Record<string, any> {
  const out: Record<string, any> = {}
  for (const k of Object.keys(fields)) {
    const c = confidence[k]
    if (c === null || c === undefined || c >= min) out[k] = fields[k]
  }
  return out
}

function buildPayload(columnMap: any[], fields: Record<string, any>): Record<string, any> {
  const out: Record<string, any> = {}
  if (!Array.isArray(columnMap)) return out
  for (const c of columnMap) {
    if (!c?.targetColumn) continue
    let v: any
    if (c.constant !== undefined) v = c.constant
    else if (c.template) v = renderTemplate(c.template, fields)
    else if (c.fieldKey) v = fields[c.fieldKey]
    if ((v === undefined || v === null || v === '') && c.default !== undefined) v = c.default
    if (v === undefined || v === null) continue
    out[c.targetColumn] = applyTransform(v, c.transform)
  }
  return out
}

function buildChildPayloads(childMaps: any[] | undefined, fields: Record<string, any>): Array<{ targetChildModel: string; parentColumn: string; rows: any[]; wipeBeforeWrite?: boolean }> {
  if (!Array.isArray(childMaps)) return []
  const out: any[] = []
  for (const c of childMaps) {
    const arr = fields[c.sourceArrayFieldKey]
    if (!Array.isArray(arr)) continue
    const rows = arr.map((item: any) => buildPayload(c.columnMap, item))
    out.push({ targetChildModel: c.targetChildModel, parentColumn: c.parentColumn, rows, wipeBeforeWrite: !!c.wipeBeforeWrite })
  }
  return out
}

async function writeChildren(parentId: string | undefined, children: ReturnType<typeof buildChildPayloads>): Promise<void> {
  if (!parentId || !children?.length) return
  for (const ch of children) {
    const Child = ModelRegistry.get(ch.targetChildModel)
    if (!Child) continue
    if (ch.wipeBeforeWrite) {
      const existing: any[] = await Child.findAll({ where: { [ch.parentColumn]: parentId } } as any).catch(() => [])
      for (const row of existing) await Child.delete?.(row.id).catch(() => {})
    }
    for (const row of ch.rows) {
      await Child.create({ ...row, [ch.parentColumn]: parentId }).catch((err: any) => logger.warn(`[documents.targetMapping] child write failed`, err))
    }
  }
}

function applyOnConflict(payload: Record<string, any>, existing: Record<string, any>, policy: string): Record<string, any> {
  if (policy === 'overwrite') return payload
  if (policy === 'fail') {
    for (const k of Object.keys(payload)) {
      if (existing[k] !== undefined && existing[k] !== null && existing[k] !== '' && existing[k] !== payload[k]) {
        throw new Error(`onConflict=fail: ${k} already set (existing=${existing[k]}, incoming=${payload[k]})`)
      }
    }
    return payload
  }
  // skip_if_set: only write columns currently null/undefined/empty
  const out: Record<string, any> = {}
  for (const k of Object.keys(payload)) {
    const cur = existing[k]
    if (cur === undefined || cur === null || cur === '') out[k] = payload[k]
  }
  return out
}

// ─── Transforms ────────────────────────────────────────────────────

function applyTransform(value: any, transform?: string): any {
  if (!transform) return value
  switch (transform) {
    case 'as_iso_date': {
      if (value instanceof Date) return value.toISOString().slice(0, 10)
      const d = new Date(value); return isNaN(d.getTime()) ? value : d.toISOString().slice(0, 10)
    }
    case 'as_iso_datetime': {
      const d = value instanceof Date ? value : new Date(value)
      return isNaN(d.getTime()) ? value : d.toISOString()
    }
    case 'as_decimal':  { const n = Number(value); return Number.isFinite(n) ? n : value }
    case 'as_integer':  { const n = parseInt(String(value), 10); return Number.isFinite(n) ? n : value }
    case 'as_boolean':  return typeof value === 'string' ? /^(true|yes|y|1)$/i.test(value) : !!value
    case 'upper':       return typeof value === 'string' ? value.toUpperCase() : value
    case 'lower':       return typeof value === 'string' ? value.toLowerCase() : value
    case 'trim':        return typeof value === 'string' ? value.trim() : value
    default:            return value
  }
}

function renderTemplate(tpl: string, fields: Record<string, any>): string {
  return tpl.replace(/\$\{([^}]+)\}/g, (_, k) => {
    const v = fields[k.trim()]
    return v === undefined || v === null ? '' : String(v)
  })
}

// ─── Staging path ──────────────────────────────────────────────────

async function stageProposal(
  doc: any,
  mapping: any,
  action: 'create' | 'update',
  recordId: string | undefined,
  payload: Record<string, any>,
  childPayloads: any[],
  Target: any,
): Promise<void> {
  const P = ModelRegistry.get('doc_target_proposals')
  if (!P) return
  let diff: any = null
  if (action === 'update' && recordId) {
    const existing = await Target.findById(recordId).catch(() => null)
    if (existing) {
      diff = {}
      for (const k of Object.keys(payload)) {
        if (existing[k] !== payload[k]) diff[k] = { from: existing[k], to: payload[k] }
      }
    }
  }
  const yyyy = new Date().getFullYear()
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase()
  await P.create({
    code: `DTP-${yyyy}-${rand}`,
    documentId: doc.id,
    mappingId: mapping.id,
    targetModel: mapping.targetModel,
    targetRecordId: recordId,
    proposedAction: action,
    payload,
    childPayloads,
    diff,
    state: 'pending',
  })
  eventBus.emit('documents:target_proposal_created', { documentId: doc.id, mappingId: mapping.id, targetModel: mapping.targetModel, action })
}

// ─── Approval path (called from a UI action) ───────────────────────

export async function applyProposal(proposalId: string, reviewedByUserId?: string, notes?: string): Promise<any> {
  const P = ModelRegistry.get('doc_target_proposals')
  if (!P) throw new Error('doc_target_proposals not registered')
  const prop: any = (await P.findAll({ where: { id: proposalId }, limit: 1 } as any))[0]
  if (!prop) throw new Error(`proposal ${proposalId} not found`)
  if (prop.state !== 'pending' && prop.state !== 'approved') throw new Error(`proposal is ${prop.state}, must be pending or approved`)

  const Target = ModelRegistry.get(prop.targetModel)
  if (!Target) throw new Error(`target model ${prop.targetModel} not registered`)

  try {
    let targetRecordId = prop.targetRecordId
    if (prop.proposedAction === 'update' && targetRecordId) {
      await Target.update(targetRecordId, prop.payload)
    } else {
      const created: any = await Target.create(prop.payload)
      targetRecordId = created?.id
    }
    if (targetRecordId && Array.isArray(prop.childPayloads)) {
      await writeChildren(targetRecordId, prop.childPayloads.map((c: any) => ({ ...c, wipeBeforeWrite: !!c.wipeBeforeWrite })))
    }
    await P.update(proposalId, {
      state: 'applied',
      appliedAt: new Date().toISOString(),
      reviewedAt: new Date().toISOString(),
      reviewedByUserId,
      reviewNotes: notes,
      targetRecordId,
    })
    eventBus.emit('documents:target_proposal_applied', { proposalId, targetRecordId })
    return { ok: true, targetRecordId }
  } catch (err: any) {
    await P.update(proposalId, { state: 'failed', errorMessage: String(err?.message || err).slice(0, 1000) }).catch(() => {})
    throw err
  }
}

export async function rejectProposal(proposalId: string, reviewedByUserId?: string, notes?: string): Promise<void> {
  const P = ModelRegistry.get('doc_target_proposals')
  if (!P) throw new Error('doc_target_proposals not registered')
  await P.update(proposalId, {
    state: 'rejected',
    reviewedAt: new Date().toISOString(),
    reviewedByUserId,
    reviewNotes: notes,
  })
  eventBus.emit('documents:target_proposal_rejected', { proposalId })
}
