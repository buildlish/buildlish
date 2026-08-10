import type { Request, Response, RouterType } from '@buildlish/core'

import { AiMemory } from '../models/AiMemory.model'
import { Router } from "@buildlish/core";

/**
 * Memory browse / pin / delete endpoints — powers the Memory tab
 * in the Yahya conversation sidebar.
 *
 *   GET    /api/ai/memories              recent memories, newest first
 *   GET    /api/ai/memories/:id          single memory
 *   POST   /api/ai/memories/:id/pin      flip the `pinned` flag (kept
 *                                         from decay)
 *   DELETE /api/ai/memories/:id          soft-delete
 *
 * The `pinned` field doesn't need to exist on the schema for the
 * route to work — we store it on `metadata.pinned`. That keeps the
 * route additive (no migration) and lets the existing MemoryRetriever
 * read it later.
 */
export function createMemoriesRouter(): RouterType {
  const router = Router()

  router.get('/memories', async (req: Request, res: Response) => {
    try {
      const limit = clamp(Number(req.query.limit) || 50, 1, 200)
      const kind = req.query.kind ? String(req.query.kind) : undefined
      const q = req.query.q ? String(req.query.q).trim() : ''
      const where: Record<string, any> = {}
      if (kind) where.kind = kind
      let rows: any[] = await (AiMemory as any).findAll({ where, limit } as any).catch(() => [])
      if (q) {
        const needle = q.toLowerCase()
        rows = rows.filter((r) => String(r.text || '').toLowerCase().includes(needle))
      }
      rows.sort((a, b) =>
        new Date(b.updatedAt || b.createdAt || 0).getTime() -
        new Date(a.updatedAt || a.createdAt || 0).getTime(),
      )
      res.json(rows.map(serialize))
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error('[memories route] list failed:', err)
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/memories/:id', async (req: Request, res: Response) => {
    try {
      const row: any = await (AiMemory as any).findById(req.params.id)
      if (!row) return res.status(404).json({ ok: false, error: 'Memory not found' })
      res.json(serialize(row))
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/memories/:id/pin', async (req: Request, res: Response) => {
    try {
      const row: any = await (AiMemory as any).findById(req.params.id)
      if (!row) return res.status(404).json({ ok: false, error: 'Memory not found' })
      const meta = { ...(row.metadata || {}) }
      meta.pinned = !meta.pinned
      await (AiMemory as any).update(req.params.id, { metadata: meta } as any)
      const updated: any = await (AiMemory as any).findById(req.params.id)
      res.json(serialize(updated))
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.delete('/memories/:id', async (req: Request, res: Response) => {
    try {
      await (AiMemory as any).delete(req.params.id)
      res.json({ ok: true })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}

function serialize(row: any) {
  return {
    id: row.id,
    kind: row.kind,
    text: row.text,
    scope: row.scope,
    subjectModel: row.subjectModel,
    subjectId: row.subjectId,
    confidence: row.confidence,
    agentCode: row.agentCode,
    source: row.source,
    pinned: !!row.metadata?.pinned,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function clamp(n: number, min: number, max: number): number {
  if (Number.isNaN(n)) return min
  return Math.max(min, Math.min(max, n))
}
