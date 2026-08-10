import type { Request, Response, RouterType } from '@buildlish/core'

import { POSConfig } from '../models/POSConfig.model'
import { POSSession } from '../models/POSSession.model'
import { POSOrder } from '../models/POSOrder.model'
import { POSOrderLine } from '../models/POSOrderLine.model'
import { POSPaymentMethod } from '../models/POSPaymentMethod.model'
import { POSPayment } from '../models/POSPayment.model'
import { POSCategory } from '../models/POSCategory.model'
import { POSCategoryProduct } from '../models/POSCategoryProduct.model'
import { POSEngine } from '../services/POSEngine'
import { ReceiptGenerator } from '../services/ReceiptGenerator'
import { Router } from "@buildlish/core";

/**
 * POS HTTP surface.
 *
 *   GET   /configs                  list active terminals
 *   GET   /configs/:code            one terminal + capability/setup info
 *   GET   /catalog/:configCode      touch-grid data (categories + products)
 *
 *   POST  /sessions/open            { configCode, openingCash }
 *   POST  /sessions/:id/close       { closingCash, differenceNote? }
 *   POST  /sessions/:id/cash        { kind, amount, reason? }
 *
 *   POST  /orders                   { sessionId, configId, customerId? }
 *   POST  /orders/:id/lines         { productId, qty, unitPriceOverride?, note? }
 *   DELETE /orders/lines/:id
 *   POST  /orders/:id/payments      { methodId, amount, tenderedAmount?, externalReference? }
 *   POST  /orders/:id/void          { reason }
 *   POST  /orders/:id/receipt       { reprintReason? } — generates a new receipt row
 *   GET   /orders/:id/receipt/latest
 *
 * The auto-generated /api/v1/<table> endpoints from ApiRouter
 * cover plain CRUD. These routes wrap the engine for cashier
 * workflows that need cross-row logic.
 */
export function createPosRouter(): RouterType {
  const router = Router()

  // ── Configs + catalog ────────────────────────────────────────

  router.get('/configs', async (_req: Request, res: Response) => {
    const rows: any[] = await (POSConfig as any).findAll({
      where: { isActive: true }, limit: 50,
    } as any).catch(() => [])
    res.json(rows)
  })

  router.get('/configs/:code', async (req: Request, res: Response) => {
    const rows: any[] = await (POSConfig as any).findAll({
      where: { code: req.params.code }, limit: 1,
    } as any).catch(() => [])
    if (!rows.length) return res.status(404).json({ ok: false, error: 'Not found' })
    res.json(rows[0])
  })

  router.get('/catalog/:configCode', async (req: Request, res: Response) => {
    // Returns categories + their products + tile metadata so the
    // terminal can render the touch grid in one round trip.
    try {
      const config: any = (await (POSConfig as any).findAll({
        where: { code: req.params.configCode }, limit: 1,
      } as any).catch(() => []))?.[0]
      if (!config) return res.status(404).json({ ok: false, error: 'Config not found' })

      const categories: any[] = await (POSCategory as any).findAll({
        where: { isActive: true }, limit: 200,
      } as any).catch(() => [])
      categories.sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))

      const links: any[] = await (POSCategoryProduct as any).findAll({ limit: 5000 } as any).catch(() => [])
      const byCategory = new Map<string, any[]>()
      for (const l of links) {
        if (!byCategory.has(l.categoryId)) byCategory.set(l.categoryId, [])
        byCategory.get(l.categoryId)!.push(l)
      }

      // Hydrate products. Soft import to keep POS working when the
      // products module isn't loaded (returns empty arrays).
      const productIds = links.map((l) => l.productId).filter(Boolean)
      const productsById: Record<string, any> = {}
      try {
        const { ModelRegistry } = await import('@buildlish/core')
        const Product = ModelRegistry.get('products')
        if (Product && productIds.length > 0) {
          for (const id of productIds) {
            const p = await Product.findById(id).catch(() => null)
            if (p) productsById[p.id] = p
          }
        }
      } catch { /* tolerate */ }

      const payload = categories.map((c) => ({
        id: c.id,
        code: c.code,
        name: c.name,
        color: c.color,
        icon: c.icon,
        displayLayout: c.displayLayout,
        sequence: c.sequence,
        products: (byCategory.get(c.id) || [])
          .sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))
          .map((link) => {
            const p = productsById[link.productId]
            return p ? {
              id: p.id,
              code: p.code,
              name: p.name,
              price: Number(p.price ?? p.salePrice ?? 0),
              imageUrl: link.imageUrl || p.imageUrl,
              pinned: !!link.pinned,
            } : null
          }).filter(Boolean),
      }))
      res.json({ config, categories: payload })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  // ── Sessions ─────────────────────────────────────────────────

  router.post('/sessions/open', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const config: any = (await (POSConfig as any).findAll({
        where: { code: String(body.configCode || '') }, limit: 1,
      } as any).catch(() => []))?.[0]
      if (!config) return res.status(404).json({ ok: false, error: 'Config not found' })
      const session = await POSEngine.openSession({
        configId: config.id,
        userId: resolveUserId(req),
        openingCash: Number(body.openingCash ?? 0),
        forceResume: !!body.forceResume,
      })
      res.json({ ok: true, session })
    } catch (err: any) {
      const status = err?.httpStatus ?? 500
      res.status(status).json({ ok: false, code: err?.code, error: err?.message || String(err) })
    }
  })

  router.post('/sessions/:id/close', async (req: Request, res: Response) => {
    try {
      const session = await POSEngine.closeSession({
        sessionId: req.params.id,
        closingCash: Number(req.body?.closingCash ?? 0),
        differenceNote: req.body?.differenceNote,
      })
      res.json({ ok: true, session })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, code: err?.code, error: err?.message || String(err) })
    }
  })

  router.post('/sessions/:id/cash', async (req: Request, res: Response) => {
    try {
      const movement = await POSEngine.recordCashMovement({
        sessionId: req.params.id,
        kind: req.body?.kind,
        amount: Number(req.body?.amount ?? 0),
        reason: req.body?.reason,
        approvedBy: req.body?.approvedBy,
      })
      res.json({ ok: true, movement })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  // ── Orders ───────────────────────────────────────────────────

  router.post('/orders', async (req: Request, res: Response) => {
    try {
      const order = await POSEngine.createOrder({
        sessionId: req.body?.sessionId,
        configId: req.body?.configId,
        userId: resolveUserId(req),
        customerId: req.body?.customerId,
        tableNo: req.body?.tableNo,
      })
      res.json({ ok: true, order })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/orders/:id', async (req: Request, res: Response) => {
    const order: any = await (POSOrder as any).findById(req.params.id).catch(() => null)
    if (!order) return res.status(404).json({ ok: false, error: 'Not found' })
    const lines: any[] = await (POSOrderLine as any).findAll({
      where: { orderId: order.id }, limit: 200,
    } as any).catch(() => [])
    const payments: any[] = await (POSPayment as any).findAll({
      where: { orderId: order.id }, limit: 50,
    } as any).catch(() => [])
    res.json({ order, lines, payments })
  })

  router.post('/orders/:id/lines', async (req: Request, res: Response) => {
    try {
      const line = await POSEngine.addLine({
        orderId: req.params.id,
        productId: req.body?.productId,
        qty: Number(req.body?.qty ?? 1),
        unitPriceOverride: req.body?.unitPriceOverride,
        note: req.body?.note,
      })
      res.json({ ok: true, line })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.delete('/orders/lines/:id', async (req: Request, res: Response) => {
    try {
      await POSEngine.removeLine({ lineId: req.params.id })
      res.json({ ok: true })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/orders/:id/payments', async (req: Request, res: Response) => {
    try {
      const result = await POSEngine.applyPayment({
        orderId: req.params.id,
        methodId: req.body?.methodId,
        amount: Number(req.body?.amount ?? 0),
        tenderedAmount: req.body?.tenderedAmount != null ? Number(req.body.tenderedAmount) : undefined,
        externalReference: req.body?.externalReference,
      })
      res.json({ ok: true, ...result })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, code: err?.code, error: err?.message || String(err) })
    }
  })

  router.post('/orders/:id/void', async (req: Request, res: Response) => {
    try {
      const order = await POSEngine.voidOrder({
        orderId: req.params.id,
        userId: resolveUserId(req),
        reason: String(req.body?.reason || ''),
      })
      res.json({ ok: true, order })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/orders/:id/receipt', async (req: Request, res: Response) => {
    try {
      const receipt = await ReceiptGenerator.generate({
        orderId: req.params.id,
        kind: req.body?.kind,
        reprintReason: req.body?.reprintReason,
        printedBy: resolveUserId(req),
      })
      res.json({ ok: true, receipt })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  // ── Payment methods quick list ───────────────────────────────

  router.get('/payment-methods', async (_req: Request, res: Response) => {
    const rows: any[] = await (POSPaymentMethod as any).findAll({
      where: { isActive: true }, limit: 50,
    } as any).catch(() => [])
    rows.sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))
    res.json(rows)
  })

  // ── Day-end Z report (current session) ───────────────────────

  router.get('/sessions/:id/z-report', async (req: Request, res: Response) => {
    const session: any = await (POSSession as any).findById(req.params.id).catch(() => null)
    if (!session) return res.status(404).json({ ok: false, error: 'Not found' })
    res.json(session)
  })

  return router
}

function resolveUserId(req: Request): string {
  return String((req as any).user?.id ?? 'dev')
}
