import { BaseModel, Model } from '@buildlish/core'

/**
 * Document — the universal record for any file, link, or note held by
 * the platform. `typeId` references a data-driven DocumentType so new
 * kinds need no schema change.
 *
 * Improvements over Odoo's documents.document and Midday's documents:
 *   - Type is a FK to DocumentType (Odoo uses tags, Midday uses an
 *     enum) — fully dynamic.
 *   - Polymorphic attachment lives in DocumentAttachment, not on the
 *     document itself, so one doc can attach to N records across modules.
 *     Odoo's `res_model`/`res_id` is N:1 only.
 *   - Structured fields live in DocumentFieldValue, so "find passports
 *     expiring in 60 days" is one indexed query — no jsonb scan.
 *   - First-class request linkage (`requestItemId`) so a document
 *     uploaded via the customer portal is auditable end-to-end.
 *   - Pessimistic lock + alias + favorites borrowed from Odoo.
 */
@Model({
  tableName: 'doc_documents',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Document extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80 },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    // ─── Type (the dynamic part) ───────────────────────────────────
    typeId: { type: 'uuid', reference: { table: 'doc_types', field: 'id', onDelete: 'SET NULL' } },
    typeCode: { type: 'string', length: 80 },                                   // denorm for fast filters
    folderId: { type: 'uuid', reference: { table: 'doc_folders', field: 'id', onDelete: 'SET NULL' } },

    // ─── Shape ──────────────────────────────────────────────────────
    documentShape: {
      type: 'enum',
      enumName: 'doc_document_shape_enum',
      enum: ['file', 'note', 'link', 'email', 'recording', 'form_submission', 'generated', 'signature_envelope'],
      required: true,
      default: 'file',
    },
    linkUrl: { type: 'string', length: 1000 },                                  // when documentShape='link'
    noteHtml: { type: 'text' },                                                 // when documentShape='note'

    // ─── Current version pointer (DocumentVersion holds bytes) ─────
    currentVersionId: { type: 'uuid', reference: { table: 'doc_document_versions', field: 'id', onDelete: 'SET NULL' } },
    versionCount: { type: 'integer', default: 1 },
    fileSize: { type: 'bigint' },                                               // denorm of current version
    mimeType: { type: 'string', length: 100 },
    pageCount: { type: 'integer' },
    fileExtension: { type: 'string', length: 20 },
    durationSeconds: { type: 'integer' },                                       // audio/video

    // ─── Search ─────────────────────────────────────────────────────
    contentText: { type: 'text' },                                              // OCR / parser output
    language: { type: 'string', length: 10 },
    fts: { type: 'jsonb' },                                                     // {simple, english, arabic, …} populated by trigger

    // ─── AI metadata ────────────────────────────────────────────────
    aiSummary: { type: 'text' },
    aiTags: { type: 'jsonb' },                                                  // [{tag, confidence}]
    aiClassification: { type: 'string', length: 100 },                          // suggested DocumentType.code
    aiClassificationTypeId: { type: 'uuid', reference: { table: 'doc_types', field: 'id', onDelete: 'SET NULL' } },
    aiClassificationConfidence: { type: 'decimal', precision: 5, scale: 4 },
    aiKeyValuePairs: { type: 'jsonb' },                                         // before promotion to DocumentFieldValue
    aiModelId: { type: 'string', length: 100 },
    embedding: { type: 'jsonb' },                                               // until pgvector adapter is wired

    // ─── Processing pipeline ────────────────────────────────────────
    processingState: {
      type: 'enum',
      enumName: 'doc_document_processing_state_enum',
      enum: ['pending', 'uploading', 'queued', 'extracting', 'classifying', 'summarizing', 'embedding', 'validating', 'ready', 'failed', 'rejected', 'awaiting_review'],
      required: true,
      default: 'pending',
    },
    processingError: { type: 'string', length: 1000 },

    // ─── Validation outcome ────────────────────────────────────────
    validationState: {
      type: 'enum',
      enumName: 'doc_document_validation_state_enum',
      enum: ['not_required', 'pending', 'passed', 'warnings', 'failed', 'waived'],
      default: 'not_required',
    },
    validationIssues: { type: 'jsonb' },                                        // [{rule, severity, message, autoFixed}]

    // ─── Expiry tracking (driven by DocumentType.hasExpiry) ────────
    expiresAt: { type: 'date' },
    expiryWarningSentAt: { type: 'datetime' },
    isExpired: { type: 'boolean', default: false },

    // ─── Source / origin ────────────────────────────────────────────
    sourceChannel: {
      type: 'enum',
      enumName: 'doc_source_channel_enum',
      enum: ['upload', 'email', 'inbox_item', 'api', 'mobile_capture', 'sync_external', 'generated', 'imported', 'request_portal', 'mcp_agent'],
      default: 'upload',
    },
    sourceUrl: { type: 'string', length: 500 },
    inboxItemId: { type: 'uuid' },                                              // FK declared loosely — acc_inbox_items may not be installed

    // ─── Request linkage (when uploaded via DocumentRequest) ───────
    requestItemId: { type: 'uuid', reference: { table: 'doc_request_items', field: 'id', onDelete: 'SET NULL' } },
    requestId: { type: 'uuid', reference: { table: 'doc_requests', field: 'id', onDelete: 'SET NULL' } },

    // ─── Retention / legal hold ─────────────────────────────────────
    retentionUntil: { type: 'date' },
    isLegalHold: { type: 'boolean', default: false },
    legalHoldReason: { type: 'string', length: 500 },
    legalHoldSetAt: { type: 'datetime' },
    legalHoldSetByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── Ownership / sensitivity ───────────────────────────────────
    ownerUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    accessLevel: {
      type: 'enum',
      enumName: 'doc_access_level_enum',
      enum: ['private', 'team', 'company', 'partner_shared', 'public_link'],
      default: 'team',
      required: true,
    },
    sensitivity: {
      type: 'enum',
      enumName: 'doc_sensitivity_enum',
      enum: ['public', 'internal', 'confidential', 'restricted', 'pii', 'pci', 'phi'],
      default: 'internal',
    },

    // ─── Pessimistic lock (Odoo-inspired) ──────────────────────────
    lockedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    lockedAt: { type: 'datetime' },
    lockReason: { type: 'string', length: 200 },

    // ─── Symbolic alias (Odoo shortcut_document_id) ────────────────
    aliasOfDocumentId: { type: 'uuid', reference: { table: 'doc_documents', field: 'id', onDelete: 'CASCADE' } },     // null = original; if set, this row is a pointer

    // ─── Favorites ─────────────────────────────────────────────────
    favoritedByUserIds: { type: 'jsonb' },

    // ─── Counters ──────────────────────────────────────────────────
    viewCount: { type: 'integer', default: 0 },
    downloadCount: { type: 'integer', default: 0 },
    lastAccessedAt: { type: 'datetime' },

    tags: { type: 'jsonb' },                                                    // free-form, in addition to typeId
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['typeId'] },
    { columns: ['typeCode'] },
    { columns: ['folderId'] },
    { columns: ['documentShape'] },
    { columns: ['processingState'] },
    { columns: ['validationState'] },
    { columns: ['expiresAt', 'isExpired'] },
    { columns: ['ownerUserId'] },
    { columns: ['sensitivity'] },
    { columns: ['isLegalHold'] },
    { columns: ['requestId'] },
    { columns: ['requestItemId'] },
    { columns: ['aliasOfDocumentId'] },
    { columns: ['inboxItemId'] },
  ]

  // ─── Server actions ─────────────────────────────────────────────

  /**
   * Manually re-run the extraction worker for one or more documents.
   * Useful when a DocumentType's extractionTemplate has changed and
   * existing rows need re-parsing.
   */
  static async actionReextract(ids: string[]) {
    const { runExtractionForDocument } = await import('../src/extraction')
    let ok = 0, failed = 0
    for (const id of ids) {
      try { await runExtractionForDocument(id); ok++ }
      catch { failed++ }
    }
    return {
      effect: 'notification' as const,
      type: failed === 0 ? 'success' : 'warning',
      title: 'Re-extraction complete',
      message: `Re-extracted ${ok} / ${ids.length} document${ids.length === 1 ? '' : 's'}${failed ? ` — ${failed} failed` : ''}.`,
    }
  }

  /**
   * Re-run target-mapping fan-out without re-extracting. Picks up newly
   * added DocumentTargetMapping rows for documents that already have
   * extracted field values.
   */
  static async actionApplyTargetMappings(ids: string[]) {
    const { applyTargetMappings } = await import('../src/targetMapping')
    let applied = 0, staged = 0, skipped = 0, failed = 0
    for (const id of ids) {
      try {
        const r = await applyTargetMappings(id, { trigger: 'manual' })
        applied += r.applied; staged += r.staged; skipped += r.skipped; failed += r.failed
      } catch { failed++ }
    }
    return {
      effect: 'notification' as const,
      type: failed > 0 ? 'warning' : (applied + staged > 0 ? 'success' : 'info'),
      title: 'Target mapping fan-out',
      message: `Applied ${applied}, staged ${staged}, skipped ${skipped}${failed ? `, failed ${failed}` : ''}.`,
    }
  }
}
