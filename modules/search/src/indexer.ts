/**
 * SearchIndexer — owns writes to `search_index`.
 *
 * Two entry points:
 *
 *   • `reindex(model, recordId)` — sync upsert. Called from a queue
 *     handler so the calling write path stays fast. Modules opt in by
 *     enqueuing on their `afterCreate` / `afterUpdate` / `afterDelete`
 *     hooks via `enqueueReindex()` below.
 *
 *   • `reindexBulk(model, recordIds[])` — used by the "Reindex all"
 *     admin route; processes one at a time but in a tight loop.
 *
 * The indexer never blocks on embedding failures — a row that can't
 * get its vector this attempt is written with `embedding=NULL` so
 * keyword search keeps working. The queue retries the row on its own
 * schedule.
 */
import { ModelRegistry, logger } from '@buildlish/core'
import { getSearchable } from './registry.js'
import { embed } from './embedder.js'
import type { SearchableSpec } from './types.js'

const M = (name: string) => ModelRegistry.getAllModels().get(name)

/**
 * Build the text body, title, snippet, facets from a source row.
 * Pure function — no DB calls — so it's easy to test and the indexer
 * can call it whether the source row is loaded by id or supplied by
 * the caller (matters for delete-tombstone paths).
 */
export function projectRow(row: any, spec: SearchableSpec): {
  title: string
  snippet: string
  body: string
  facets: Record<string, any> | null
  boost: number
  url: string | null
  icon: string | null
} {
  const get = (k: string) => {
    const v = row[k]
    if (v == null) return ''
    if (typeof v === 'string') return v
    if (typeof v === 'object' && (v as any).en) return String((v as any).en)  // translatable {locale:value}
    return String(v)
  }

  const fieldValues = spec.fields.map(get).filter(Boolean)
  const titleField = spec.titleField ?? spec.fields.find((f) => typeof row[f] === 'string')
  const title = titleField ? get(titleField) : (fieldValues[0] || '')
  const snippetField = spec.snippetField ? get(spec.snippetField) : ''
  const snippet = (snippetField || fieldValues.slice(0, 3).join(' · ')).slice(0, 240)
  const body = fieldValues.join(' \n ').slice(0, 16_000)
  const icon = spec.iconField ? get(spec.iconField) : null
  const url = spec.urlFor ? (spec.urlFor(row) ?? null) : null

  let facets: Record<string, any> | null = null
  if (spec.facets) {
    const f = spec.facets(row)
    facets = f && Object.keys(f).length > 0 ? f : null
  }

  const boost = (spec.boost?.(row) ?? 1) || 1

  return { title, snippet, body, facets, boost, url, icon }
}

/**
 * Index (or re-index) a single record. Returns true on a real write,
 * false on a skipped no-op (row missing, model not registered, stale).
 */
export async function reindex(model: string, recordId: string): Promise<boolean> {
  const spec = getSearchable(model)
  if (!spec) {
    logger.debug(`[search.indexer] no spec for ${model} — skipping`)
    return false
  }

  const Source = M(model)
  if (!Source) {
    logger.warn(`[search.indexer] source model "${model}" not in registry — skipping`)
    return false
  }
  const SearchIndex = M('search_index')
  if (!SearchIndex) {
    logger.warn(`[search.indexer] search_index not registered — skipping`)
    return false
  }

  const row: any = await Source.findById(recordId).catch(() => null)
  if (!row) {
    // Source was deleted between the enqueue and now — tombstone the
    // index row so it can't show up in results.
    await unindex(model, recordId)
    return true
  }

  const proj = projectRow(row, spec)
  const sourceUpdatedAt = (row.updatedAt || row.updated_at || row.createdAt || new Date()).toString()

  // Embedding is best-effort. Failure → null vector; row still indexed
  // for keyword. Skipping when the body is empty saves an LLM call.
  let vector: number[] | null = null
  if (spec.embed && proj.body.trim()) {
    vector = await embed(`${proj.title}\n\n${proj.body}`)
  }

  // Upsert by (model, recordId) — the unique constraint enforces one
  // row per record. We hit the SearchIndex CRUD path so the
  // SearchIndex multiTenant=true filter applies automatically.
  const existing: any[] = await SearchIndex.findAll({
    where: { model, recordId },
    limit: 1,
  }).catch(() => [])

  const payload: Record<string, any> = {
    model,
    recordId,
    title: proj.title || null,
    snippet: proj.snippet || null,
    body: proj.body || null,
    facets: proj.facets,
    boost: proj.boost,
    icon: proj.icon,
    url: proj.url,
    embedding: vector,
    sourceUpdatedAt,
    indexedAt: new Date().toISOString(),
  }

  if (existing.length > 0) {
    await SearchIndex.update(existing[0].id, payload)
  } else {
    await SearchIndex.create(payload)
  }
  return true
}

/** Delete an index row when the source record is removed. */
export async function unindex(model: string, recordId: string): Promise<void> {
  const SearchIndex = M('search_index')
  if (!SearchIndex) return
  const existing: any[] = await SearchIndex.findAll({
    where: { model, recordId },
    limit: 1,
  }).catch(() => [])
  if (existing.length > 0) await SearchIndex.delete(existing[0].id)
}

/**
 * Convenience for module hooks: enqueue a reindex through the queue
 * module so it runs out of the calling write path. Idempotent on
 * `search:reindex:${model}:${id}` within a 60s window — collapses
 * burst writes (e.g. an importer that updates 1000 rows in 200ms).
 *
 * Falls back to inline reindex when the queue module isn't installed.
 */
export async function enqueueReindex(model: string, recordId: string): Promise<void> {
  try {
    const { QueueProcessor } = await import('@buildlish/module-queue')
    await QueueProcessor.enqueue({
      name: `Reindex ${model}/${recordId}`,
      jobType: 'search_reindex',
      payload: { model, recordId },
      queue: 'search',
      priority: 30,
      idempotencyKey: `search:reindex:${model}:${recordId}`,
      idempotencyWindowSec: 60,    // collapse burst writes within 60s
      maxAttempts: 3,
      backoffStrategy: 'exponential',
      module: 'search',
      referenceModel: model,
      referenceId: recordId,
    })
  } catch {
    // Queue not installed — fall through to inline.
    await reindex(model, recordId).catch((err) =>
      logger.warn(`[search.indexer] inline reindex failed for ${model}/${recordId}: ${err?.message}`)
    )
  }
}

/** Bulk reindex for the "Rebuild index" admin path. */
export async function reindexBulk(model: string, ids?: string[]): Promise<{ indexed: number; skipped: number }> {
  const Source = M(model)
  if (!Source) return { indexed: 0, skipped: 0 }
  const rows: any[] = ids
    ? await Source.findAll({ where: { id: ids }, limit: ids.length })
    : await Source.findAll({ limit: 10_000 })
  let indexed = 0, skipped = 0
  for (const r of rows) {
    const ok = await reindex(model, r.id).catch(() => false)
    if (ok) indexed++; else skipped++
  }
  return { indexed, skipped }
}
