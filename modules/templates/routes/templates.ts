import type { Request, Response, RouterType } from '@buildlish/core'

import { BusinessTemplate } from '../models/BusinessTemplate.model'
import { TemplateInstance } from '../models/TemplateInstance.model'
import { TemplateInstaller } from '../services/TemplateInstaller'
import { Router } from "@buildlish/core";

/**
 * Templates API.
 *
 *   GET    /templates                marketplace catalog (status='published')
 *   GET    /templates/:code          one template
 *   POST   /templates                author (draft) — agent or human
 *   POST   /templates/:code/publish  flip draft → published
 *   POST   /templates/:code/install  provision a workspace from the template
 *   GET    /instances                what's been installed on this tenant
 *   GET    /instances/:id            install detail + step history
 */
export function createTemplatesRouter(): RouterType {
  const router = Router()

  router.get('/templates', async (req: Request, res: Response) => {
    try {
      const where: Record<string, any> = {}
      if (req.query.status) where.status = String(req.query.status)
      else where.status = 'published'
      if (req.query.vertical) where.vertical = String(req.query.vertical)
      const rows: any[] = await (BusinessTemplate as any).findAll({
        where, limit: 200,
      } as any).catch(() => [])
      rows.sort((a, b) => (b.installCount ?? 0) - (a.installCount ?? 0))
      res.json(rows)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/templates/:code', async (req: Request, res: Response) => {
    const rows: any[] = await (BusinessTemplate as any).findAll({
      where: { code: req.params.code }, limit: 1,
    } as any).catch(() => [])
    if (!rows.length) return res.status(404).json({ ok: false, error: 'Not found' })
    res.json(rows[0])
  })

  router.post('/templates', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const code = String(body.code || '').trim()
      if (!code) return res.status(400).json({ ok: false, error: 'code required' })
      const existing: any[] = await (BusinessTemplate as any).findAll({
        where: { code }, limit: 1,
      } as any).catch(() => [])
      if (Array.isArray(existing) && existing.length > 0) {
        await (BusinessTemplate as any).update(existing[0].id, body)
        const updated = await (BusinessTemplate as any).findById(existing[0].id)
        return res.json({ ok: true, template: updated })
      }
      const created = await (BusinessTemplate as any).create({
        ...body,
        code,
        status: body.status || 'draft',
        authorRef: body.authorRef || resolveAuthor(req),
      })
      res.json({ ok: true, template: created })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/templates/:code/publish', async (req: Request, res: Response) => {
    try {
      const rows: any[] = await (BusinessTemplate as any).findAll({
        where: { code: req.params.code }, limit: 1,
      } as any).catch(() => [])
      if (!rows.length) return res.status(404).json({ ok: false, error: 'Not found' })
      await (BusinessTemplate as any).update(rows[0].id, { status: 'published' })
      res.json({ ok: true })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/templates/:code/install', async (req: Request, res: Response) => {
    try {
      const tenantId = String((req as any).user?.tenantId || 'dev')
      const result = await TemplateInstaller.install({
        templateCode: req.params.code,
        tenantId,
        installedBy: resolveAuthor(req),
        skip: req.body?.skip,
      })
      res.json(result)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/instances', async (_req: Request, res: Response) => {
    try {
      const rows: any[] = await (TemplateInstance as any).findAll({
        limit: 200,
      } as any).catch(() => [])
      res.json(rows)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/instances/:id', async (req: Request, res: Response) => {
    const row: any = await (TemplateInstance as any).findById(req.params.id).catch(() => null)
    if (!row) return res.status(404).json({ ok: false, error: 'Not found' })
    res.json(row)
  })

  return router
}

function resolveAuthor(req: Request): string {
  const uid = (req as any).user?.id
  return uid ? `user_${uid}` : 'user_dev'
}
