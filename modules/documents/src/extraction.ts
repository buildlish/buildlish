/**
 * AI / OCR extraction worker (interface + dispatcher).
 *
 * Documents flow through a pipeline:
 *   pending → extracting → classifying → embedding → validating → ready
 *
 * This module owns the *contract* and the *dispatcher* — the actual
 * provider calls (Anthropic, OpenAI, Textract, Donut, Tesseract) live
 * behind ExtractionProvider implementations registered via
 * `registerExtractionProvider`. The provider chosen for each run is
 * declared on the DocumentType.extractionTemplate.kind.
 *
 * Result: extracted fields are written via the documents SDK as
 * DocumentFieldValue rows with `source='llm_extraction'` or `'ocr'`,
 * then the validation engine is run, and the document transitions to
 * `processingState='ready'` or `'awaiting_review'` based on confidence
 * vs DocumentType.aiConfidenceThreshold.
 */
import { ModelRegistry, logger, eventBus } from '@buildlish/core'
import { writeFieldValues } from './sdk'
import { validateDocument } from './validation'
import { applyTargetMappings } from './targetMapping'

export interface ExtractedField {
  fieldKey: string
  value: any
  confidence?: number
}

export interface ExtractionResult {
  modelId: string
  provider: string
  fields: ExtractedField[]
  contentText?: string
  language?: string
  summary?: string
  tags?: Array<{ tag: string; confidence?: number }>
  classification?: { typeCode?: string; typeId?: string; confidence?: number }
  rawResponse?: any
  tokensUsed?: number
  durationMs?: number
}

export interface ExtractionInput {
  documentId: string
  fileUrl: string                    // signed URL or storage path resolved by the provider
  mimeType?: string
  type: any                          // full DocumentType row
  targetFields: string[]             // from type.fieldSchema
  template: any                      // type.extractionTemplate
}

export interface ExtractionProvider {
  name: string
  supports(template: any, mimeType?: string): boolean
  extract(input: ExtractionInput): Promise<ExtractionResult>
}

// ─── Registry ──────────────────────────────────────────────────────
const providers: ExtractionProvider[] = []

export function registerExtractionProvider(p: ExtractionProvider): void {
  providers.push(p)
  logger.info(`[documents.extraction] registered provider: ${p.name}`)
}

export function listProviders(): string[] {
  return providers.map((p) => p.name)
}

function pickProvider(template: any, mimeType?: string): ExtractionProvider | null {
  for (const p of providers) {
    try { if (p.supports(template, mimeType)) return p } catch {}
  }
  return null
}

// ─── Built-in noop / fallback provider ─────────────────────────────
const noopProvider: ExtractionProvider = {
  name: 'noop',
  supports: () => true,
  async extract({ documentId }: ExtractionInput): Promise<ExtractionResult> {
    logger.warn(`[documents.extraction] no real provider registered — document ${documentId} kept unchanged`)
    return { modelId: 'noop', provider: 'noop', fields: [], tokensUsed: 0, durationMs: 0 }
  },
}

// ─── Worker entrypoint ─────────────────────────────────────────────
export async function runExtractionForDocument(documentId: string): Promise<ExtractionResult> {
  const D = ModelRegistry.getAllModels().get('doc_documents')
  const T = ModelRegistry.getAllModels().get('doc_types')
  if (!D || !T) throw new Error('[documents.extraction] models not registered')

  const doc: any = (await D.findAll({ where: { id: documentId }, limit: 1 }))[0]
  if (!doc) throw new Error(`document ${documentId} not found`)
  if (!doc.typeId) {
    logger.info(`[documents.extraction] document ${documentId} has no typeId; skipping`)
    await D.update(documentId, { processingState: 'ready' })
    return { modelId: 'skipped', provider: 'noop', fields: [] }
  }

  const type: any = (await T.findAll({ where: { id: doc.typeId }, limit: 1 }))[0]
  if (!type) {
    logger.warn(`[documents.extraction] type ${doc.typeId} not found`)
    await D.update(documentId, { processingState: 'ready' })
    return { modelId: 'skipped', provider: 'noop', fields: [] }
  }

  if (!type.aiAutoExtract) {
    await D.update(documentId, { processingState: 'ready' })
    return { modelId: 'skipped', provider: 'noop', fields: [] }
  }

  await D.update(documentId, { processingState: 'extracting' })
  eventBus.emit('documents:extraction_started', { documentId, typeId: type.id })

  const template = type.extractionTemplate || {}
  const schema = Array.isArray(type.fieldSchema) ? type.fieldSchema : []
  const targetFields = Array.isArray(template.targetFields)
    ? template.targetFields
    : schema.map((f: any) => f.key)

  // Resolve current version URL — for now the file path is on the version row
  let fileUrl = ''
  const V = ModelRegistry.getAllModels().get('doc_document_versions')
  if (V && doc.currentVersionId) {
    const v: any = (await V.findAll({ where: { id: doc.currentVersionId }, limit: 1 }))[0]
    if (v) fileUrl = v.storagePath || ''
  }

  const provider = pickProvider(template, doc.mimeType) || noopProvider

  let result: ExtractionResult
  try {
    result = await provider.extract({
      documentId, fileUrl, mimeType: doc.mimeType, type, targetFields, template,
    })
  } catch (err: any) {
    logger.error(`[documents.extraction] provider ${provider.name} failed`, { error: err?.message })
    await D.update(documentId, { processingState: 'failed', processingError: err?.message })
    eventBus.emit('documents:extraction_failed', { documentId, error: err?.message })
    throw err
  }

  // Promote extracted fields → DocumentFieldValue rows
  if (result.fields.length > 0) {
    await writeFieldValues(documentId, doc.typeId, result.fields.map((f) => ({
      fieldKey: f.fieldKey,
      value: f.value,
      source: provider.name === 'noop' ? 'manual_entry' : 'llm_extraction',
      sourceModelId: result.modelId,
      extractionConfidence: f.confidence,
    })))
  }

  // Stamp document with AI metadata
  const updates: any = {
    aiModelId: result.modelId,
    aiSummary: result.summary,
    aiTags: result.tags,
    contentText: result.contentText,
    language: result.language,
  }
  if (result.classification?.typeId) {
    updates.aiClassificationTypeId = result.classification.typeId
    updates.aiClassification = result.classification.typeCode
    updates.aiClassificationConfidence = result.classification.confidence
  }
  await D.update(documentId, updates)

  // Run validation engine
  await D.update(documentId, { processingState: 'validating' })
  const validation = await validateDocument(documentId)

  // Final state: if any field below confidence threshold OR validation failed → awaiting_review
  const threshold = Number(type.aiConfidenceThreshold ?? 0.8)
  const anyLowConfidence = result.fields.some((f) => typeof f.confidence === 'number' && f.confidence < threshold)
  const finalState =
    validation.state === 'failed' || anyLowConfidence ? 'awaiting_review' : 'ready'

  await D.update(documentId, { processingState: finalState })
  eventBus.emit('documents:extraction_completed', { documentId, finalState, validationState: validation.state, tokensUsed: result.tokensUsed })

  // Best-effort target-mapping fan-out: writes extracted values into
  // any model declared by an active DocumentTargetMapping. Never throws
  // back here — extraction itself succeeded.
  try {
    await applyTargetMappings(documentId, { trigger: 'on_extraction' })
  } catch (err: any) {
    logger.warn(`[documents.extraction] target mapping fan-out failed for ${documentId}`, { error: err?.message })
  }

  return result
}
