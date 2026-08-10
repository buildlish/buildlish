import type { Request, Response, RouterType } from '@buildlish/core'

import { KnowledgeGraph } from '../services/KnowledgeGraph'
import { KnowledgeNode } from '../models/KnowledgeNode.model'
import { KnowledgeLink } from '../models/KnowledgeLink.model'
import { Router } from "@buildlish/core";

/**
 * /api/knowledge/graph — server-side graph traversal endpoints.
 *
 *   POST /graph/slice       { focal, hops, maxNodes, edgeTypes?, minScore? }
 *   POST /graph/related     { focal, limit?, types? }
 *   POST /graph/path        { from, to, maxHops? }
 *   GET  /graph/nodes       full node list (paged) — for the
 *                           Obsidian-style overview graph
 *   GET  /graph/nodes/:id   single node + neighbours
 *   POST /graph/links       manually create an edge (source='user')
 *   DELETE /graph/links/:id remove an edge
 *
 * The slice / related / path endpoints are the AI's primary
 * discovery surface; the nodes / links endpoints power the visual
 * graph view in the browser.
 */
export function createGraphRouter(): RouterType {
  const router = Router()

  router.post('/graph/slice', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const slice = await KnowledgeGraph.slice({
        focal: Array.isArray(body.focal) ? body.focal : [],
        hops: typeof body.hops === 'number' ? body.hops : undefined,
        maxNodes: typeof body.maxNodes === 'number' ? body.maxNodes : undefined,
        edgeTypes: Array.isArray(body.edgeTypes) ? body.edgeTypes : undefined,
        minScore: typeof body.minScore === 'number' ? body.minScore : undefined,
      })
      res.json(slice)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/graph/related', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const list = await KnowledgeGraph.related({
        focal: Array.isArray(body.focal) ? body.focal : [],
        limit: typeof body.limit === 'number' ? body.limit : undefined,
        types: Array.isArray(body.types) ? body.types : undefined,
      })
      res.json(list)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/graph/path', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const path = await KnowledgeGraph.suggestPath({
        from: body.from,
        to: body.to,
        maxHops: typeof body.maxHops === 'number' ? body.maxHops : undefined,
      })
      res.json({ ok: true, path })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/graph/nodes', async (req: Request, res: Response) => {
    try {
      const type = req.query.type ? String(req.query.type) : undefined
      const limit = clamp(Number(req.query.limit) || 500, 1, 2000)
      const where: Record<string, any> = { isActive: true }
      if (type) where.type = type
      const rows: any[] = await (KnowledgeNode as any).findAll({ where, limit } as any).catch(() => [])
      res.json(rows.map(serializeNode))
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/graph/nodes/:id', async (req: Request, res: Response) => {
    try {
      const node: any = await (KnowledgeNode as any).findById(req.params.id).catch(() => null)
      if (!node) return res.status(404).json({ ok: false, error: 'Node not found' })
      const slice = await KnowledgeGraph.slice({
        focal: [node.id],
        hops: 1,
        maxNodes: 40,
      })
      res.json({ ok: true, node: serializeNode(node), slice })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/graph/links', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const fromNodeId = String(body.fromNodeId || '')
      const toNodeId = String(body.toNodeId || '')
      if (!fromNodeId || !toNodeId) {
        return res.status(400).json({ ok: false, error: 'fromNodeId and toNodeId required' })
      }
      const link = await (KnowledgeLink as any).create({
        fromNodeId,
        toNodeId,
        edgeType: body.edgeType || 'references',
        weight: typeof body.weight === 'number' ? body.weight : 0.6,
        label: body.label || null,
        source: 'user',
        metadata: body.metadata || null,
      })
      res.json({ ok: true, link })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.delete('/graph/links/:id', async (req: Request, res: Response) => {
    try {
      await (KnowledgeLink as any).delete(req.params.id)
      res.json({ ok: true })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}

function serializeNode(row: any) {
  return {
    id: row.id,
    type: row.type,
    key: row.key,
    title: row.title,
    summary: row.summary,
    refModel: row.refModel,
    refId: row.refId,
    parentNodeId: row.parentNodeId,
    autoDerived: row.autoDerived,
    score: row.score,
    metadata: row.metadata,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function clamp(n: number, min: number, max: number): number {
  if (Number.isNaN(n)) return min
  return Math.max(min, Math.min(max, n))
}
