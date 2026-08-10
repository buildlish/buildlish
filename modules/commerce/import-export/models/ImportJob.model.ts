import { BaseModel, Model } from '@buildlish/core'

/**
 * ImportJob — one bulk import attempt. Drives the progress UI +
 * stores the per-row results for error reporting.
 *
 * Lifecycle: `queued` → `parsing` → `validating` → `importing`
 *            → `completed` | `failed` | `cancelled`.
 *
 * `mapping` is the column→field map the merchant confirmed in the
 * wizard. `summary` ends up with counts + error sample.
 */
@Model({
  tableName: 'commerce_import_jobs',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A bulk import job — CSV/JSON in, model rows out.',
    module: 'commerce.import_export',
    nameField: 'filename',
    summaryFields: ['targetModel', 'state', 'totalRows', 'successRows', 'failedRows'],
  },
})
export class ImportJob extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    /** Display name — original filename. */
    filename: { type: 'string', length: 250 },

    /** Model table being imported into (products / contacts /
     *  pricelist_items / etc). */
    targetModel: { type: 'string', length: 100, required: true },

    /** File contents — kept inline for small files (≤2MB). Bigger
     *  files reference an S3 / storage path via `sourceUrl`. */
    sourceContent: { type: 'text' },
    sourceUrl: { type: 'url' },

    format: {
      type: 'enum',
      enumName: 'commerce_import_format',
      enum: ['csv', 'tsv', 'json', 'jsonl'],
      default: 'csv',
    },

    state: {
      type: 'enum',
      enumName: 'commerce_import_state',
      enum: ['queued', 'parsing', 'validating', 'importing', 'completed', 'failed', 'cancelled'],
      default: 'queued',
    },

    /** Source-column → target-field mapping. Required when the
     *  job moves out of `queued` — wizard fills this in. */
    mapping: { type: 'jsonb' },

    /** Behaviour flags. */
    upsertByField: { type: 'string', length: 100 },     // dedupe column
    dryRun: { type: 'boolean', default: false },

    /** Progress + outcomes. */
    totalRows: { type: 'integer', default: 0 },
    processedRows: { type: 'integer', default: 0 },
    successRows: { type: 'integer', default: 0 },
    failedRows: { type: 'integer', default: 0 },

    /** Sampled per-row errors (first 200) for the failure UI. */
    errors: { type: 'jsonb' },

    /** Per-state timestamps. */
    startedAt: { type: 'datetime' },
    finishedAt: { type: 'datetime' },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['targetModel'] },
    { columns: ['state'] },
    { columns: ['createdAt'] },
  ]
}
