import type { Request, Response, RouterType } from '@buildlish/core'

import { WhatsAppTemplate } from '../models/WhatsAppTemplate.model'
import { WhatsAppTemplateComponent } from '../models/WhatsAppTemplateComponent.model'
import { TemplateManager } from '../services/TemplateManager'
import { Router } from "@buildlish/core";

/**
 * /api/whatsapp/templates — author + submit + sync templates.
 *
 *   GET    /templates?channelId=…                list
 *   GET    /templates/:id                         read + components
 *   POST   /templates                             create (draft)
 *   PATCH  /templates/:id                         update meta fields
 *   POST   /templates/:id/components              add component
 *   PATCH  /templates/components/:id              edit component
 *   DELETE /templates/components/:id              remove component
 *   POST   /templates/:id/submit                  submit to Meta
 *   POST   /templates/:id/sync                    pull latest status from Meta
 *   POST   /templates/sync_all                    sync the whole channel
 *
 * Edits that touch components auto-rerender `componentsJson` on
 * the parent so subsequent sends don't reassemble from per-row
 * components.
 */
export function createTemplatesRouter(): RouterType {
  const router = Router()

  router.get('/templates', async (req: Request, res: Response) => {
    try {
      const where: Record<string, any> = {}
      if (req.query.channelId) where.channelId = String(req.query.channelId)
      if (req.query.status) where.status = String(req.query.status)
      if (req.query.category) where.category = String(req.query.category)
      const rows: any[] = await (WhatsAppTemplate as any).findAll({
        where, limit: 200,
      } as any).catch(() => [])
      res.json(rows)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/templates/:id', async (req: Request, res: Response) => {
    try {
      const tpl: any = await (WhatsAppTemplate as any).findById(req.params.id).catch(() => null)
      if (!tpl) return res.status(404).json({ ok: false, error: 'Template not found' })
      const components: any[] = await (WhatsAppTemplateComponent as any).findAll({
        where: { templateId: tpl.id }, limit: 20,
      } as any).catch(() => [])
      components.sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))
      res.json({ template: tpl, components })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/templates', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const created: any = await (WhatsAppTemplate as any).create({
        channelId: body.channelId,
        name: body.name,
        category: body.category || 'utility',
        language: body.language || 'en',
        status: 'draft',
        purpose: body.purpose,
        description: body.description,
      })
      res.json({ template: created })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.patch('/templates/:id', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const patch: Record<string, any> = {}
      for (const k of ['name', 'category', 'language', 'purpose', 'description', 'isActive']) {
        if (k in body) patch[k] = body[k]
      }
      await (WhatsAppTemplate as any).update(req.params.id, patch)
      const updated: any = await (WhatsAppTemplate as any).findById(req.params.id)
      res.json({ template: updated })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/templates/:id/components', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const created: any = await (WhatsAppTemplateComponent as any).create({
        templateId: req.params.id,
        componentType: body.componentType,
        format: body.format || 'text',
        text: body.text,
        exampleMediaUrl: body.exampleMediaUrl,
        buttons: body.buttons,
        variables: body.variables,
        sequence: body.sequence ?? 10,
      })
      await TemplateManager.rerenderComponentsJson(req.params.id).catch(() => null)
      res.json({ component: created })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.patch('/templates/components/:id', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const patch: Record<string, any> = {}
      for (const k of ['componentType', 'format', 'text', 'exampleMediaUrl', 'buttons', 'variables', 'sequence']) {
        if (k in body) patch[k] = body[k]
      }
      await (WhatsAppTemplateComponent as any).update(req.params.id, patch)
      const updated: any = await (WhatsAppTemplateComponent as any).findById(req.params.id)
      if (updated?.templateId) {
        await TemplateManager.rerenderComponentsJson(updated.templateId).catch(() => null)
      }
      res.json({ component: updated })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.delete('/templates/components/:id', async (req: Request, res: Response) => {
    try {
      const c: any = await (WhatsAppTemplateComponent as any).findById(req.params.id).catch(() => null)
      await (WhatsAppTemplateComponent as any).delete(req.params.id)
      if (c?.templateId) {
        await TemplateManager.rerenderComponentsJson(c.templateId).catch(() => null)
      }
      res.json({ ok: true })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/templates/:id/submit', async (req: Request, res: Response) => {
    const result = await TemplateManager.submitTemplate(req.params.id)
    res.json(result)
  })

  router.post('/templates/:id/sync', async (req: Request, res: Response) => {
    const result = await TemplateManager.syncTemplate(req.params.id)
    res.json(result)
  })

  router.post('/templates/sync_all', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const channelId = String(body.channelId || '')
      if (!channelId) return res.status(400).json({ ok: false, error: 'channelId required' })
      const result = await TemplateManager.syncAllForChannel(channelId)
      res.json(result)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}
