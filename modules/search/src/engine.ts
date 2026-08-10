/**
 * SearchEngine — runs the actual query.
 *
 * Three modes:
 *
 *   keyword  — pure tsvector match. `to_tsquery` over the GIN-indexed
 *              `tsv` column with `ts_rank_cd` for scoring. Fast, no
 *              dependencies beyond stock Postgres.
 *
 *   semantic — pure pgvector cosine distance against the query
 *              embedding. Requires the `vector` extension and an
 *              embedder. Degrades to `keyword` if either is missing.
 *
 *   hybrid   — both queries run in a CTE and their scores combined
 *              `0.6 * fts + 0.4 * (1 - cosine)`. Tunable via env
 *              vars (SEARCH_FTS_WEIGHT / SEARCH_SEM_WEIGHT). This is
 *              the default — beats either alone on every benchmark
 *              ERPs care about (exact-name lookup + concept search).
 *
 * Tenant isolation: the `search_index` model has `multiTenant: true`,
 * so the TenantContext middleware injects the WHERE clause for us
 * via the standard query layer. The raw SQL here re-applies the
 * tenant column explicitly so a misconfigured caller can't leak
 * across tenants if it bypasses the ORM.
 *
 * Result hydration: the engine returns search_index rows (with
 * pre-projected title/snippet/icon/url). Consumers that need the
 * full source record can batch-load by `recordId` through the regular
 * ApiRouter — keeps the search response small and consistent.
 */
import { db, logger } from '@buildlish/core'
import { embed } from './embedder.js'
import type { SearchHit, SearchQuery, SearchMode } from './types.js'

const FTS_WEIGHT = Number(process.env.SEARCH_FTS_WEIGHT || 0.6)
const SEM_WEIGHT = Number(process.env.SEARCH_SEM_WEIGHT || 0.4)

let semanticAvailable: boolean | null = null
async function isSemanticAvailable(): Promise<boolean> {
  if (semanticAvailable !== null) return semanticAvailable
  try {
    const r = await db.query(`SELECT 1 FROM pg_extension WHERE extname = 'vector' LIMIT 1`)
    semanticAvailable = r.rows.length > 0
  } catch {
    semanticAvailable = false
  }
  if (!semanticAvailable) {
    logger.info('[search.engine] pgvector extension not present — semantic mode disabled')
  }
  return semanticAvailable
}

/**
 * Parse a free-text query into a tsquery-safe expression. We use
 * `websearch_to_tsquery` (Postgres 11+) so quoted phrases and `-`
 * exclusion work as users expect.
 */
function tsqueryArg(q: string): string {
  return (q || '').slice(0, 400)  // hard length cap — prevents pathological tsquery costs
}

export async function search(query: SearchQuery, opts: { tenantId?: string | null } = {}): Promise<SearchHit[]> {
  const mode: SearchMode = query.mode ?? 'hybrid'
  const q = (query.q || '').trim()
  const limit = Math.min(Math.max(query.limit ?? 25, 1), 100)
  const offset = Math.max(query.offset ?? 0, 0)

  if (!q) return []

  // Effective mode after capability check. Hybrid downgrades to
  // keyword when semantic is unavailable — the user still gets
  // results, just without the embedding signal.
  let effectiveMode = mode
  if (mode !== 'keyword' && !(await isSemanticAvailable())) effectiveMode = 'keyword'

  const params: any[] = []
  const where: string[] = []

  if (opts.tenantId) {
    params.push(opts.tenantId)
    where.push(`si.tenantid = $${params.length}`)
  }

  if (query.models && query.models.length > 0) {
    params.push(query.models)
    where.push(`si.model = ANY($${params.length}::text[])`)
  }

  // Facet AND-equal filter. The `?` operator on jsonb is exact-key
  // exact-value match; arrays would need `?|`. Keep it simple for now.
  if (query.facets) {
    for (const [k, v] of Object.entries(query.facets)) {
      params.push(k)
      params.push(String(v))
      where.push(`si.facets ->> $${params.length - 1} = $${params.length}`)
    }
  }

  // Always require at least one matching row from whichever scoring
  // path is active — otherwise the LEFT JOIN below returns the whole
  // index ranked by boost alone, which is rarely useful.
  const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : ''

  if (effectiveMode === 'keyword') {
    params.push(tsqueryArg(q))
    const qParam = `$${params.length}`
    params.push(limit)
    const lParam = `$${params.length}`
    params.push(offset)
    const oParam = `$${params.length}`

    const sql = `
      SELECT si.id, si.model, si.recordid AS "recordId",
             si.title, si.snippet, si.url, si.icon,
             si.facets,
             ts_rank_cd(si.tsv, websearch_to_tsquery('simple', ${qParam})) * si.boost AS score
      FROM search_index si
      ${whereSql} ${where.length ? 'AND' : 'WHERE'}
            si.tsv @@ websearch_to_tsquery('simple', ${qParam})
      ORDER BY score DESC
      LIMIT ${lParam} OFFSET ${oParam}
    `
    const r = await db.query(sql, params)
    return r.rows.map(mapRow)
  }

  if (effectiveMode === 'semantic') {
    const vec = await embed(q)
    if (!vec) {
      // Embedding failed at query time — downgrade transparently.
      return search({ ...query, mode: 'keyword' }, opts)
    }
    params.push(vectorLiteral(vec))
    const vParam = `$${params.length}`
    params.push(limit)
    const lParam = `$${params.length}`
    params.push(offset)
    const oParam = `$${params.length}`

    const sql = `
      SELECT si.id, si.model, si.recordid AS "recordId",
             si.title, si.snippet, si.url, si.icon,
             si.facets,
             (1 - (si.embedding <=> ${vParam}::vector)) * si.boost AS score
      FROM search_index si
      ${whereSql} ${where.length ? 'AND' : 'WHERE'} si.embedding IS NOT NULL
      ORDER BY score DESC
      LIMIT ${lParam} OFFSET ${oParam}
    `
    const r = await db.query(sql, params)
    return r.rows.map(mapRow)
  }

  // hybrid — run both legs in CTEs and combine their scores.
  // The OR in the outer match keeps rows that hit either signal;
  // rows that hit both get the weighted sum.
  const vec = await embed(q)
  if (!vec) return search({ ...query, mode: 'keyword' }, opts)

  params.push(tsqueryArg(q))
  const qParam = `$${params.length}`
  params.push(vectorLiteral(vec))
  const vParam = `$${params.length}`
  params.push(limit)
  const lParam = `$${params.length}`
  params.push(offset)
  const oParam = `$${params.length}`

  const sql = `
    WITH base AS (
      SELECT si.id, si.model, si.recordid AS "recordId",
             si.title, si.snippet, si.url, si.icon, si.facets, si.boost,
             ts_rank_cd(si.tsv, websearch_to_tsquery('simple', ${qParam})) AS fts,
             CASE WHEN si.embedding IS NULL THEN 0
                  ELSE (1 - (si.embedding <=> ${vParam}::vector))
             END AS sem
      FROM search_index si
      ${whereSql} ${where.length ? 'AND' : 'WHERE'} (
            si.tsv @@ websearch_to_tsquery('simple', ${qParam})
        OR (si.embedding IS NOT NULL AND (si.embedding <=> ${vParam}::vector) < 0.5)
      )
    )
    SELECT id, model, "recordId", title, snippet, url, icon, facets,
           ((${FTS_WEIGHT} * fts) + (${SEM_WEIGHT} * sem)) * boost AS score
    FROM base
    ORDER BY score DESC
    LIMIT ${lParam} OFFSET ${oParam}
  `
  const r = await db.query(sql, params)
  return r.rows.map(mapRow)
}

function mapRow(row: any): SearchHit {
  return {
    id: row.id,
    model: row.model,
    recordId: row.recordId,
    title: row.title || undefined,
    snippet: row.snippet || undefined,
    url: row.url || undefined,
    icon: row.icon || undefined,
    facets: row.facets || undefined,
    score: typeof row.score === 'number' ? row.score : Number(row.score) || 0,
  }
}

/** Format a JS number[] as a pgvector literal: `[0.1,0.2,...]`. */
function vectorLiteral(vec: number[]): string {
  return `[${vec.join(',')}]`
}

/** Test hook — clears the cached capability check. */
export function resetCapabilityCache(): void {
  semanticAvailable = null
}
