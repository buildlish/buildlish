import type { Request, Response, RouterType } from '@buildlish/core'

import { Artifact } from '../models/Artifact.model'
import { ArtifactVersion } from '../models/ArtifactVersion.model'
import { ArtifactBranch } from '../models/ArtifactBranch.model'
import { ArtifactStore } from '../services/ArtifactStore'
import { Router } from "@buildlish/core";

/**
 * Artifact + branch CRUD.
 *
 *   GET    /artifacts?branchId=&path=         list
 *   GET    /artifacts/:id                     read head
 *   POST   /artifacts                         create OR write
 *   PATCH  /artifacts/:id                     write a new version
 *   GET    /artifacts/:id/versions            list history
 *   GET    /artifacts/:id/versions/:vid       read a specific version
 *   GET    /branches                          list
 *   POST   /branches                          create
 *   PATCH  /branches/:id                      update (status, name, …)
 *
 * The store handles disk mirroring + version append automatically;
 * routes are intentionally thin so the same logic also runs from
 * the agent skills (`scaffold_module`, `extend_module`).
 */
export function createArtifactsRouter(): RouterType {
  const router = Router()
  const store = new ArtifactStore()

  router.get('/artifacts', async (req: Request, res: Response) => {
    try {
      const where: Record<string, any> = {}
      if (req.query.branchId) where.branchId = String(req.query.branchId)
      if (req.query.path) where.path = String(req.query.path)
      if (req.query.status) where.status = String(req.query.status)
      const rows: any[] = await (Artifact as any).findAll({
        where, limit: 200,
      } as any).catch(() => [])
      res.json(rows)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/artifacts/:id', async (req: Request, res: Response) => {
    const row: any = await (Artifact as any).findById(req.params.id).catch(() => null)
    if (!row) return res.status(404).json({ ok: false, error: 'Not found' })
    res.json(row)
  })

  router.post('/artifacts', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const tenantId = resolveTenant(req)
      const result = await store.write({
        artifactId: body.artifactId,
        path: String(body.path),
        kind: String(body.kind || inferKind(body.path)),
        body: String(body.body ?? ''),
        branchId: body.branchId ?? null,
        authorRef: body.authorRef || resolveUserRef(req),
        aiRunId: body.aiRunId ?? null,
        rationale: body.rationale,
        message: body.message,
        tenantId,
      })
      res.json({ ok: true, ...result })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.patch('/artifacts/:id', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const current: any = await (Artifact as any).findById(req.params.id).catch(() => null)
      if (!current) return res.status(404).json({ ok: false, error: 'Not found' })
      const tenantId = resolveTenant(req)
      const result = await store.write({
        artifactId: current.id,
        path: body.path ?? current.path,
        kind: body.kind ?? current.kind,
        body: body.body ?? current.body,
        branchId: body.branchId ?? current.branchId,
        authorRef: body.authorRef || resolveUserRef(req),
        message: body.message,
        rationale: body.rationale,
        tenantId,
      })
      res.json({ ok: true, ...result })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/artifacts/:id/versions', async (req: Request, res: Response) => {
    try {
      const rows: any[] = await (ArtifactVersion as any).findAll({
        where: { artifactId: req.params.id }, limit: 200, orderBy: 'sequence desc',
      } as any).catch(() => [])
      res.json(rows)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/artifacts/:id/versions/:vid', async (req: Request, res: Response) => {
    const v: any = await (ArtifactVersion as any).findById(req.params.vid).catch(() => null)
    if (!v) return res.status(404).json({ ok: false, error: 'Not found' })
    res.json(v)
  })

  // ── Branches ───────────────────────────────────────────────────

  router.get('/branches', async (req: Request, res: Response) => {
    const where: Record<string, any> = {}
    if (req.query.status) where.status = String(req.query.status)
    const rows: any[] = await (ArtifactBranch as any).findAll({
      where, limit: 100,
    } as any).catch(() => [])
    res.json(rows)
  })

  router.post('/branches', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const name = body.name || `agent/yahya-${new Date().toISOString().slice(0, 10)}-${Math.random().toString(36).slice(2, 6)}`
      const created = await (ArtifactBranch as any).create({
        name,
        summary: body.summary,
        source: body.source || 'user',
        status: 'open',
        aiRunId: body.aiRunId ?? null,
      })
      res.json({ ok: true, branch: created })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.patch('/branches/:id', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const patch: Record<string, any> = {}
      for (const k of ['summary', 'status', 'notes', 'name']) if (k in body) patch[k] = body[k]
      await (ArtifactBranch as any).update(req.params.id, patch)
      const updated = await (ArtifactBranch as any).findById(req.params.id)
      res.json({ ok: true, branch: updated })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}

// ── helpers ────────────────────────────────────────────────────────

function inferKind(filePath: string): string {
  if (!filePath) return 'ts'
  const ext = filePath.split('.').pop()?.toLowerCase() ?? 'ts'
  if (['ts', 'tsx', 'js', 'jsx', 'json', 'md', 'sql', 'css', 'html', 'yaml'].includes(ext)) return ext
  return 'ts'
}

function resolveTenant(req: Request): string {
  return String((req as any).user?.tenantId ?? (req.headers['x-tenant-id'] ?? 'dev'))
}

function resolveUserRef(req: Request): string {
  const uid = (req as any).user?.id
  return uid ? `user:${uid}` : 'user:dev'
}
