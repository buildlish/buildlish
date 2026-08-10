/**
 * /api/customization/packs/*
 *
 * The minimum surface to make Customization Packs usable end-to-end
 * without a Studio UI: list, get, import (POST body or file path),
 * export, apply (re-run the applier without a server restart), and
 * deactivate (turn a pack off without deleting its row).
 *
 * Auth: every route requires a bearer token. We don't gate per
 * tenant here because the API router itself wires TenantContext
 * from the JWT — the manifest's scopeTenantId is the trust boundary.
 */
import type { Request, Response, RouterType } from '@buildlish/core'
import { Router, ModelRegistry, logger } from '@buildlish/core'
import { AuthService } from '@buildlish/module-base'
import fs from 'fs'
import path from 'path'
import { importPack, exportPack, diffPacks } from '../src/packIO.js'
import { reapplyAllActivePacks, applyPack } from '../src/applier.js'
import { customizationRegistry } from '../src/registry.js'

const M = (name: string) => ModelRegistry.getAllModels().get(name)

const verifyUser = async (req: Request): Promise<any | null> => {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  try {
    return await AuthService.verifyToken(token)
  } catch {
    return null
  }
}

const requireAuth = async (req: Request, res: Response): Promise<any | null> => {
  const user = await verifyUser(req)
  if (!user) {
    res.status(401).json({ ok: false, error: 'unauthorized' })
    return null
  }
  return user
}

export function createPacksRouter(): RouterType {
  const router = Router()

  // ── List packs ─────────────────────────────────────────────────
  router.get('/packs', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const Manifest = M('customization_manifests')
      if (!Manifest) return res.status(503).json({ ok: false, error: 'customization model unavailable' })
      const rows = await Manifest.findAll({ orderBy: { priority: 'asc' } })
      res.json({ ok: true, data: rows })
    } catch (err: any) {
      logger.error('[customization.packs] list failed', { error: err?.message })
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── Get one pack ────────────────────────────────────────────────
  router.get('/packs/:id', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const Manifest = M('customization_manifests')
      const row = await Manifest!.findById(req.params.id!)
      if (!row) return res.status(404).json({ ok: false, error: 'pack not found' })
      res.json({ ok: true, data: row })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── Import (body OR { filePath } OR { url }) ───────────────────
  // Three input modes:
  //   • { pack }     — inline JSON (admin pastes the manifest)
  //   • { filePath } — server-relative path; restricted to project root
  //   • { url }      — fetched over HTTPS. The canonical marketplace
  //                    install path. URL is recorded as `sourceFile`
  //                    so drift detection works against the remote
  //                    artifact too (re-fetches on /drift check).
  router.post('/packs/import', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const body = (req.body ?? {}) as Record<string, any>
      let file: any = body.pack
      let sourceFile: string | undefined = undefined

      if (!file && body.filePath) {
        // filePath is a server-relative path. Restrict to project
        // root to avoid arbitrary-file-read via the import endpoint.
        const projRoot = process.cwd().endsWith('/modules/web') ? path.resolve(process.cwd(), '../..') : process.cwd()
        const resolved = path.resolve(projRoot, String(body.filePath))
        if (!resolved.startsWith(projRoot)) return res.status(400).json({ ok: false, error: 'filePath must be inside project root' })
        if (!fs.existsSync(resolved)) return res.status(404).json({ ok: false, error: `file not found: ${resolved}` })
        file = JSON.parse(fs.readFileSync(resolved, 'utf8'))
        sourceFile = resolved
      }

      if (!file && body.url) {
        // Marketplace install. Only allow http/https + a sane size cap
        // so a malicious URL can't blow up the worker. Allow-list of
        // hosts comes from env (BUILDLISH_MARKETPLACE_HOSTS) when set;
        // otherwise any HTTPS host is accepted — the gateway operator
        // is responsible for the URL they paste.
        const url = String(body.url)
        if (!/^https?:\/\//i.test(url)) return res.status(400).json({ ok: false, error: 'url must be http(s)' })
        const allow = (process.env.BUILDLISH_MARKETPLACE_HOSTS || '').split(',').map((s) => s.trim()).filter(Boolean)
        if (allow.length > 0) {
          let host = ''
          try { host = new URL(url).host } catch { return res.status(400).json({ ok: false, error: 'invalid url' }) }
          if (!allow.includes(host)) return res.status(403).json({ ok: false, error: `host ${host} not in BUILDLISH_MARKETPLACE_HOSTS` })
        }
        const fetched = await fetch(url, { headers: { 'accept': 'application/json' } })
        if (!fetched.ok) return res.status(502).json({ ok: false, error: `marketplace fetch failed (${fetched.status})` })
        const text = await fetched.text()
        if (text.length > 5 * 1024 * 1024) return res.status(413).json({ ok: false, error: 'pack too large (>5 MiB)' })
        file = JSON.parse(text)
        sourceFile = url
      }

      if (!file) return res.status(400).json({ ok: false, error: 'provide { pack }, { filePath }, or { url }' })

      const out = await importPack(file, {
        sourceFile,
        scope: body.scope,
        activate: body.activate,
        reapply: body.reapply !== false,
      })
      res.json({ ok: true, data: out })
    } catch (err: any) {
      logger.error('[customization.packs] import failed', { error: err?.message })
      res.status(400).json({ ok: false, error: err?.message })
    }
  })

  // ── Export ──────────────────────────────────────────────────────
  router.get('/packs/:id/export', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const file = await exportPack(req.params.id!)
      res.setHeader('content-type', 'application/json')
      res.setHeader('content-disposition', `attachment; filename="${file.code}.pack.json"`)
      res.send(JSON.stringify(file, null, 2))
    } catch (err: any) {
      res.status(404).json({ ok: false, error: err?.message })
    }
  })

  // ── Drift check ─────────────────────────────────────────────────
  router.get('/packs/:id/drift', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const Manifest = M('customization_manifests')
      const row: any = await Manifest!.findById(req.params.id!)
      if (!row) return res.status(404).json({ ok: false, error: 'pack not found' })
      if (!row.sourceFile) return res.json({ ok: true, data: { drift: null, reason: 'no sourceFile recorded' } })
      if (!fs.existsSync(row.sourceFile)) {
        return res.json({ ok: true, data: { drift: { onlyInDb: row.operations, onlyInFile: [], changed: 0 }, reason: 'source file missing' } })
      }
      const fileOps = JSON.parse(fs.readFileSync(row.sourceFile, 'utf8')).operations || []
      const drift = diffPacks(row.operations || [], fileOps)
      res.json({ ok: true, data: { drift } })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── Apply (force-reapply all active packs) ─────────────────────
  router.post('/packs/apply', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const result = await reapplyAllActivePacks()
      res.json({ ok: true, data: result, registry: customizationRegistry.snapshot() })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── Apply one pack ad-hoc (dry-run friendly) ───────────────────
  router.post('/packs/:id/apply', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const Manifest = M('customization_manifests')
      const row: any = await Manifest!.findById(req.params.id!)
      if (!row) return res.status(404).json({ ok: false, error: 'pack not found' })
      const ops = Array.isArray(row.operations) ? row.operations : []
      const results = await applyPack({
        id: row.id,
        code: row.code,
        scopeTenantId: row.scopeTenantId,
        priority: row.priority,
        operations: ops,
      })
      res.json({ ok: true, data: { applied: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).length, results } })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── Activate / deactivate (toggle without delete) ──────────────
  router.post('/packs/:id/activate', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const Manifest = M('customization_manifests')
      await Manifest!.update(req.params.id!, { active: true })
      const result = await reapplyAllActivePacks()
      res.json({ ok: true, data: result })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.post('/packs/:id/deactivate', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const Manifest = M('customization_manifests')
      await Manifest!.update(req.params.id!, { active: false })
      const result = await reapplyAllActivePacks()
      res.json({ ok: true, data: result })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  return router
}
