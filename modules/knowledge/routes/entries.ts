import type { Request, Response, RouterType } from '@buildlish/core'
import { Router } from '@buildlish/core'

import { KnowledgeEntry } from '../models/KnowledgeEntry.model'
import { EntryIndexer } from '../services/EntryIndexer'

/**
 * /api/knowledge/entries — CRUD + slug lookups + autosave.
 *
 * Every write goes through `EntryIndexer` so the graph stays
 * fresh after every save: mirror node updated, wiki-links
 * re-parsed, scores recomputed. The indexer is fast enough
 * (sub-50ms for typical entries) that we don't background it —
 * the response includes the freshly-indexed node id so the UI
 * can refresh the inspector inline.
 *
 *   GET    /entries                  list (?q=, ?category=, ?collectionId=, ?status=)
 *   GET    /entries/:idOrSlug        read (slug lookup falls back to id)
 *   POST   /entries                  create
 *   PATCH  /entries/:id              partial update (autosave)
 *   DELETE /entries/:id              soft delete
 *   GET    /entries/suggest          link autocomplete (?q=, ?type=)
 */
export function createEntriesRouter(): RouterType {
  const router = Router()

  router.get('/entries', async (req: Request, res: Response) => {
    try {
      const q = req.query.q ? String(req.query.q).trim() : ''
      const category = req.query.category ? String(req.query.category) : undefined
      const collectionId = req.query.collectionId ? String(req.query.collectionId) : undefined
      const status = req.query.status ? String(req.query.status) : undefined
      const limit = clamp(Number(req.query.limit) || 50, 1, 200)
      const where: Record<string, any> = {}
      if (category) where.category = category
      if (collectionId) where.collectionId = collectionId
      if (status) where.status = status
      let rows: any[] = await (KnowledgeEntry as any).findAll({ where, limit } as any).catch(() => [])
      if (q) {
        const needle = q.toLowerCase()
        rows = rows.filter((r) =>
          (r.title || '').toLowerCase().includes(needle) ||
          (r.excerpt || '').toLowerCase().includes(needle),
        )
      }
      rows.sort((a, b) =>
        new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime(),
      )
      res.json(rows.map(serializeEntry))
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/entries/suggest', async (req: Request, res: Response) => {
    // Autocomplete for `[[link]]` typing. Returns up to 10 entries
    // matching the query — used by the editor when the user types
    // `[[`. Cheap title-prefix filter; no full-text.
    try {
      const q = req.query.q ? String(req.query.q).trim().toLowerCase() : ''
      if (!q) return res.json([])
      const all: any[] = await (KnowledgeEntry as any).findAll({ limit: 200 } as any).catch(() => [])
      const matches = all
        .filter((r) => (r.title || '').toLowerCase().includes(q) || (r.slug || '').toLowerCase().includes(q))
        .slice(0, 10)
        .map((r) => ({ id: r.id, title: r.title, slug: r.slug }))
      res.json(matches)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/entries/:idOrSlug', async (req: Request, res: Response) => {
    try {
      const key = req.params.idOrSlug
      let row: any = null
      if (isUuid(key)) row = await (KnowledgeEntry as any).findById(key).catch(() => null)
      if (!row) {
        const matches: any[] = await (KnowledgeEntry as any).findAll({
          where: { slug: key },
          limit: 1,
        } as any).catch(() => [])
        if (Array.isArray(matches) && matches.length > 0) row = matches[0]
      }
      if (!row) return res.status(404).json({ ok: false, error: 'Entry not found' })
      res.json(serializeEntry(row))
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/entries', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const title = String(body.title || '').trim()
      if (!title) return res.status(400).json({ ok: false, error: 'title required' })
      const slug = (body.slug && String(body.slug).trim()) || await ensureUniqueSlug(slugify(title))
      const created: any = await (KnowledgeEntry as any).create({
        title,
        slug,
        body: String(body.body || ''),
        bodyFormat: body.bodyFormat || 'markdown',
        category: body.category || 'note',
        status: body.status || 'draft',
        collectionId: body.collectionId || null,
        frontmatter: body.frontmatter || {},
      })
      const nodeId = await EntryIndexer.indexEntry(created.id).catch(() => null)
      res.json({ ok: true, entry: serializeEntry(created), nodeId })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.patch('/entries/:id', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const patch: Record<string, any> = {}
      for (const key of [
        'title', 'body', 'bodyFormat', 'category', 'status', 'collectionId',
        'frontmatter', 'pinned',
      ]) {
        if (key in body) patch[key] = body[key]
      }
      await (KnowledgeEntry as any).update(req.params.id, patch)
      const updated: any = await (KnowledgeEntry as any).findById(req.params.id)
      const nodeId = await EntryIndexer.indexEntry(updated.id).catch(() => null)
      res.json({ ok: true, entry: serializeEntry(updated), nodeId })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.delete('/entries/:id', async (req: Request, res: Response) => {
    try {
      await (KnowledgeEntry as any).delete(req.params.id)
      res.json({ ok: true })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}

function serializeEntry(row: any) {
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    body: row.body,
    bodyFormat: row.bodyFormat,
    category: row.category,
    status: row.status,
    collectionId: row.collectionId,
    frontmatter: row.frontmatter,
    excerpt: row.excerpt,
    linkCount: row.linkCount,
    backlinkCount: row.backlinkCount,
    pinned: row.pinned,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

async function ensureUniqueSlug(slug: string): Promise<string> {
  let candidate = slug || 'entry'
  let suffix = 0
  // Bounded loop — extreme tenant pathology aside, 1000 is plenty.
  while (suffix < 1000) {
    const test = suffix === 0 ? candidate : `${candidate}-${suffix}`
    const existing: any[] = await (KnowledgeEntry as any).findAll({
      where: { slug: test },
      limit: 1,
    } as any).catch(() => [])
    if (!Array.isArray(existing) || existing.length === 0) return test
    suffix++
  }
  return `${candidate}-${Date.now()}`
}

function isUuid(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)
}

function clamp(n: number, min: number, max: number): number {
  if (Number.isNaN(n)) return min
  return Math.max(min, Math.min(max, n))
}
