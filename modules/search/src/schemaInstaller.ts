/**
 * Installs the PostgreSQL extensions and the search_index column
 * augmentations that the DDL builder can't express directly:
 *
 *   • CREATE EXTENSION IF NOT EXISTS pg_trgm    — fuzzy fallback (LIKE-style speedups, used elsewhere)
 *   • CREATE EXTENSION IF NOT EXISTS vector     — pgvector for semantic search
 *
 *   • Add `tsv tsvector` GENERATED column derived from `body`/`title`
 *     so writes don't need to remember to populate it
 *   • Create GIN index on `tsv`                — keyword search
 *   • Convert `embedding` jsonb → `vector(1536)` when pgvector is available
 *   • Create ivfflat index on `embedding`      — semantic search
 *
 * Everything is wrapped in DO blocks with IF NOT EXISTS guards so this
 * script runs every boot without breaking anything that's already
 * installed. Missing pgvector logs a warning and skips the vector
 * column / index; keyword search still works.
 */
import { db, logger } from '@buildlish/core'
import { EMBEDDING_DIMS } from './embedder.js'

export async function installSchemaExtensions(): Promise<{ tsv: boolean; vector: boolean }> {
  const out = { tsv: false, vector: false }

  // pg_trgm is small and almost always allowed even on hardened
  // hosting. Install it eagerly; downstream filters use it too.
  try {
    await db.execute(`CREATE EXTENSION IF NOT EXISTS pg_trgm`)
  } catch (err: any) {
    logger.warn(`[search.schema] pg_trgm install skipped: ${err?.message}`)
  }

  // ── tsv: GENERATED column + GIN index ─────────────────────────────
  // Postgres 12+ supports `GENERATED ALWAYS AS (...) STORED`. We
  // derive tsv from `title` (weight A) and `body` (weight B) so
  // title matches outrank body matches in `ts_rank_cd`.
  try {
    await db.execute(`
      ALTER TABLE search_index
      ADD COLUMN IF NOT EXISTS tsv tsvector
      GENERATED ALWAYS AS (
        setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('simple', coalesce(body,  '')), 'B')
      ) STORED
    `)
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_search_index_tsv ON search_index USING GIN (tsv)`)
    out.tsv = true
  } catch (err: any) {
    logger.error(`[search.schema] tsv setup failed: ${err?.message}`)
  }

  // ── pgvector: extension + column type swap + ivfflat index ────────
  let hasVector = false
  try {
    await db.execute(`CREATE EXTENSION IF NOT EXISTS vector`)
    hasVector = true
  } catch (err: any) {
    logger.warn(`[search.schema] pgvector extension unavailable — semantic search disabled: ${err?.message}`)
  }

  if (hasVector) {
    try {
      // The DDL builder created `embedding` as jsonb. Swap it to a
      // real vector column if it isn't already. Conditional on the
      // current type so re-runs are no-ops.
      const colInfo = await db.query(`
        SELECT data_type, udt_name
        FROM information_schema.columns
        WHERE table_name = 'search_index' AND column_name = 'embedding'
      `).then(r => r.rows[0]).catch(() => null)

      if (colInfo && colInfo.udt_name !== 'vector') {
        await db.execute(`
          ALTER TABLE search_index
          ALTER COLUMN embedding TYPE vector(${EMBEDDING_DIMS})
          USING NULL  -- drop existing payloads; they'd be JSON-shaped
        `)
        logger.info(`[search.schema] embedding column converted to vector(${EMBEDDING_DIMS})`)
      }

      // ivfflat over cosine distance. `lists` should be ~sqrt(rows)
      // at scale; 100 is a safe starter for tables under ~10k rows.
      await db.execute(`
        CREATE INDEX IF NOT EXISTS idx_search_index_embedding
        ON search_index
        USING ivfflat (embedding vector_cosine_ops)
        WITH (lists = 100)
      `)
      out.vector = true
    } catch (err: any) {
      logger.error(`[search.schema] vector column/index setup failed: ${err?.message}`)
    }
  }

  return out
}
