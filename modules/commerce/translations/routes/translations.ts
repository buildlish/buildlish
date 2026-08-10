import type { Request, Response, RouterType } from '@buildlish/core'

import { ContentTranslation } from '../models/ContentTranslation.model'
import { Router } from "@buildlish/core";

/**
 *   GET   /api/commerce/translations/:refModel/:refId
 *   PUT   /api/commerce/translations/:refModel/:refId/:field/:locale
 *   DELETE /api/commerce/translations/:refModel/:refId/:field/:locale
 */
export function createTranslationsRouter(): RouterType {
  const router = Router()

  router.get('/translations/:refModel/:refId', async (req: Request, res: Response) => {
    const rows: any[] = await (ContentTranslation as any).findAll({
      where: { refModel: req.params.refModel, refId: req.params.refId }, limit: 200,
    } as any).catch(() => [])
    res.json(rows)
  })

  router.put('/translations/:refModel/:refId/:field/:locale', async (req: Request, res: Response) => {
    try {
      const where = {
        refModel: req.params.refModel,
        refId: req.params.refId,
        field: req.params.field,
        locale: req.params.locale,
      }
      const existing: any[] = await (ContentTranslation as any).findAll({ where, limit: 1 } as any).catch(() => [])
      const payload = {
        ...where,
        value: String(req.body?.value ?? ''),
        status: req.body?.status || 'human',
        authorRef: (req as any).user?.id ? `user:${(req as any).user.id}` : (req.body?.authorRef || 'system'),
      }
      let row: any
      if (Array.isArray(existing) && existing.length > 0) {
        await (ContentTranslation as any).update(existing[0].id, payload)
        row = await (ContentTranslation as any).findById(existing[0].id)
      } else {
        row = await (ContentTranslation as any).create(payload)
      }
      res.json({ ok: true, translation: row })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.delete('/translations/:refModel/:refId/:field/:locale', async (req: Request, res: Response) => {
    const rows: any[] = await (ContentTranslation as any).findAll({
      where: {
        refModel: req.params.refModel, refId: req.params.refId,
        field: req.params.field, locale: req.params.locale,
      }, limit: 1,
    } as any).catch(() => [])
    for (const r of rows) await (ContentTranslation as any).delete(r.id).catch(() => null)
    res.json({ ok: true })
  })

  return router
}
