import { BaseModel, Model } from '@buildlish/core'

/**
 * ReductoParseJob — audit log of every Reducto API call.
 *
 * One row per upload+parse run. Holds the document linkage, the request
 * snapshot, the raw Reducto response, and the cost/usage so admins can
 * answer "why did this document end up in awaiting_review" and "what did
 * Reducto cost us this month" without scraping logs.
 *
 * The `state` field mirrors the documents pipeline so a job row is the
 * single source of truth for one Reducto call lifecycle.
 */
@Model({
  tableName: 'reducto_parse_jobs',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ReductoParseJob extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 80 },                                        // REDUCTO-2026-XXXXXX

    // ─── Linkage ───────────────────────────────────────────────────
    documentId: { type: 'uuid', reference: { table: 'doc_documents', field: 'id', onDelete: 'CASCADE' } },
    documentVersionId: { type: 'uuid', reference: { table: 'doc_document_versions', field: 'id', onDelete: 'SET NULL' } },
    documentTypeId: { type: 'uuid', reference: { table: 'doc_types', field: 'id', onDelete: 'SET NULL' } },
    credentialId: { type: 'uuid', reference: { table: 'reducto_credentials', field: 'id', onDelete: 'SET NULL' } },
    configId: { type: 'uuid', reference: { table: 'reducto_configs', field: 'id', onDelete: 'SET NULL' } },

    // ─── Call shape ────────────────────────────────────────────────
    mode: {
      type: 'enum',
      enumName: 'reducto_job_mode_enum',
      enum: ['parse', 'extract', 'split', 'pipeline'],
      required: true,
      default: 'parse',
    },
    endpoint: { type: 'string', length: 200 },                                   // '/parse', '/extract', …

    documentUrl: { type: 'string', length: 1000 },                               // signed URL or reducto://job_id ref
    uploadedFileSize: { type: 'bigint' },
    mimeType: { type: 'string', length: 100 },

    requestPayload: { type: 'jsonb' },                                           // snapshot of body sent
    responsePayload: { type: 'jsonb' },                                          // full Reducto JSON
    chunks: { type: 'jsonb' },                                                   // denormalised chunks array
    extractedFields: { type: 'jsonb' },                                          // promoted field map { key: value }
    citations: { type: 'jsonb' },                                                // page-level citations from extract

    // ─── State ─────────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'reducto_job_state_enum',
      enum: ['pending', 'uploading', 'running', 'succeeded', 'failed', 'cancelled'],
      required: true,
      default: 'pending',
    },
    errorMessage: { type: 'string', length: 2000 },
    httpStatus: { type: 'integer' },

    // ─── Usage / cost ──────────────────────────────────────────────
    numPages: { type: 'integer', default: 0 },
    numSeconds: { type: 'decimal', precision: 14, scale: 2, default: '0' },
    estimatedCostUsd: { type: 'decimal', precision: 14, scale: 4, default: '0' },

    // ─── Timing ────────────────────────────────────────────────────
    startedAt: { type: 'timestamptz' },
    completedAt: { type: 'timestamptz' },
    durationMs: { type: 'integer' },

    // ─── Retry chain ───────────────────────────────────────────────
    attemptNumber: { type: 'integer', default: 1 },
    parentJobId: { type: 'uuid', reference: { table: 'reducto_parse_jobs', field: 'id', onDelete: 'SET NULL' } },
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['documentId'] },
    { columns: ['credentialId'] },
    { columns: ['configId'] },
    { columns: ['state'] },
    { columns: ['mode'] },
    { columns: ['startedAt'] },
  ]
}
