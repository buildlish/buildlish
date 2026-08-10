import type { Request, Response, RouterType } from '@buildlish/core'

import { ReturnEngine } from '../services/ReturnEngine'
import { Router } from "@buildlish/core";

/**
 *   POST /api/commerce/returns                 — customer request
 *   POST /api/commerce/returns/:id/approve     — merchant approve
 *   POST /api/commerce/returns/:id/reject      — merchant reject
 *   POST /api/commerce/returns/:id/receive     — inspect + restock
 *   POST /api/commerce/returns/:id/resolve     — issue refund
 *
 * Customer-facing variant lives in the storefront router (or
 * customer portal) and proxies to these.
 */
export function createReturnsRouter(): RouterType {
  const router = Router()

  router.post('/returns', async (req: Request, res: Response) => {
    try {
      const result = await ReturnEngine.request({
        salesOrderId: String(req.body?.salesOrderId || ''),
        customerId: req.body?.customerId,
        customerEmail: req.body?.customerEmail,
        customerNote: req.body?.customerNote,
        lines: Array.isArray(req.body?.lines) ? req.body.lines : [],
      })
      res.json({ ok: true, ...result })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/returns/:id/approve', async (req: Request, res: Response) => {
    try {
      const rma = await ReturnEngine.approve({
        returnId: req.params.id,
        approvedBy: (req as any).user?.id,
        issueLabel: !!req.body?.issueLabel,
      })
      res.json({ ok: true, rma })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/returns/:id/reject', async (req: Request, res: Response) => {
    try {
      const rma = await ReturnEngine.reject({
        returnId: req.params.id,
        reason: String(req.body?.reason || ''),
        rejectedBy: (req as any).user?.id,
      })
      res.json({ ok: true, rma })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/returns/:id/receive', async (req: Request, res: Response) => {
    try {
      const rma = await ReturnEngine.receive({
        returnId: req.params.id,
        receivedBy: (req as any).user?.id,
        lineInspections: Array.isArray(req.body?.lineInspections) ? req.body.lineInspections : [],
      })
      res.json({ ok: true, rma })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/returns/:id/resolve', async (req: Request, res: Response) => {
    try {
      const rma = await ReturnEngine.resolve({
        returnId: req.params.id,
        resolvedBy: (req as any).user?.id,
        refundDestination: req.body?.refundDestination,
      })
      res.json({ ok: true, rma })
    } catch (err: any) {
      res.status(err?.httpStatus ?? 500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}
