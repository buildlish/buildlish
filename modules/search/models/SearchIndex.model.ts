import { BaseModel, Model } from '@buildlish/core'

/**
 * SearchIndex — one row per indexed record across the platform.
 *
 * Schema choices (why a separate table, not columns-on-every-base-table):
 *
 *   • Opt-in is per-module — no ALTER TABLE on install/uninstall
 *   • The tsvector + embedding columns can use specialised GIN / ivfflat
 *     indexes without polluting the owning table's index footprint
 *   • Rebuilds are isolated (TRUNCATE search_index; reindex all) and
 *     don't touch the source table
 *   • Tenant isolation is enforced here once instead of relying on
 *     every consumer to JOIN through the source row
 *
 * The tradeoff is one extra JOIN per search hit. In practice the search
 * engine returns ids first and the caller hydrates by id batch through
 * the regular ApiRouter — so the JOIN doesn't appear on the hot path.
 *
 * NOTE: the `tsv` and `embedding` columns rely on PostgreSQL extensions
 * (`pg_trgm` for fuzzy fallback, `vector` for embeddings). The module's
 * initialize() runs `CREATE EXTENSION IF NOT EXISTS` for each before
 * createTable. Missing `vector` extension degrades gracefully — semantic
 * search disables, keyword search keeps working.
 */
@Model({
  tableName: 'search_index',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false,
})
export class SearchIndex extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // What this row indexes — model + record id pair is the natural key.
    // The unique index below enforces "one search row per record".
    model: { type: 'string', required: true, length: 100 },
    recordId: { type: 'uuid', required: true },

    // Display payload — what the search UI renders without re-fetching
    // the source row. Kept small (title + snippet + url + icon).
    title: { type: 'string', length: 500 },
    snippet: { type: 'text' },        // short preview, ~200 chars
    url: { type: 'string', length: 500 },
    icon: { type: 'string', length: 80 },

    // Searchable text — joined from every field the source model
    // declared as searchable, with field labels stripped. The DDL
    // builder doesn't generate the underlying tsvector column type
    // directly; the module's init script ALTERs `tsv` to be a real
    // `tsvector` GENERATED column derived from `body`. See
    // `SearchModule.installSchemaExtensions()`.
    body: { type: 'text' },

    // Stored as JSON so the type system doesn't fight pgvector. The
    // module ALTERs this to `vector(EMBEDDING_DIMS)` at init time
    // if the pgvector extension is present. Reads back as a number[].
    embedding: { type: 'json' },

    // Model-supplied facets. Kept generic so any consumer can drop
    // typed tags (`status`, `category`, `assignee_id`, etc.) and
    // filter them in queries without the engine knowing the schema.
    facets: { type: 'json' },

    // Per-row weight nudge — pushes "important" rows up the rank.
    // Default 1.0; UIs can boost recent / starred / owner-of items.
    boost: { type: 'decimal', precision: 6, scale: 3, default: 1 },

    // For freshness scoring + cache invalidation. `indexedAt` is the
    // row's last reindex; `sourceUpdatedAt` is the source record's
    // `updatedAt` when we indexed it (used to skip stale enqueues).
    indexedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    sourceUpdatedAt: { type: 'timestamptz' },
  }

  // Unique constraint on (model, recordId) lives in the indexes block.
  // Without it, a misfired double-reindex would double the row.
  static indexes = [
    { columns: ['model', 'recordId'], unique: true, name: 'uq_search_index_record' },
    { columns: ['model'] },
    { columns: ['indexedAt'] },
  ]
}
