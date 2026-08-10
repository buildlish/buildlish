import type { Request, Response, RouterType } from '@buildlish/core'

import { Channel } from '../models/Channel.model'
import { Conversation } from '../models/Conversation.model'
import { Message } from '../models/Message.model'
import { OutboxDispatcher } from '../services/OutboxDispatcher'
import { Router } from "@buildlish/core";

/**
 * /api/discuss/inbox — surfaces for the inbox UI.
 *
 *   GET    /channels                        list active channels
 *   GET    /conversations                   list (?channelId, ?stage, ?assignedUserId, ?q)
 *   GET    /conversations/:id               read one
 *   PATCH  /conversations/:id               assign / change stage / label
 *   GET    /conversations/:id/messages      thread
 *   POST   /conversations/:id/messages      compose (draft / send)
 *   POST   /messages/:id/send               approve + dispatch a pending draft
 *   POST   /messages/:id/retry              re-send a failed message
 *
 * The route layer is intentionally thin — the OutboxDispatcher
 * does the heavy lifting for sends; UI is responsible for state
 * tracking via the eventBus push the gateway forwards over the
 * websocket.
 */
export function createInboxRouter(): RouterType {
  const router = Router()

  router.get('/channels', async (_req: Request, res: Response) => {
    try {
      const rows: any[] = await (Channel as any).findAll({
        where: { isActive: true }, limit: 200,
      } as any).catch(() => [])
      // Strip config — it may contain tokens.
      res.json(rows.map((c) => ({ ...c, config: undefined })))
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/conversations', async (req: Request, res: Response) => {
    try {
      const where: Record<string, any> = {}
      if (req.query.channelId) where.channelId = String(req.query.channelId)
      if (req.query.stage) where.stage = String(req.query.stage)
      if (req.query.assignedUserId) where.assignedUserId = String(req.query.assignedUserId)
      if (req.query.assignedTeamId) where.assignedTeamId = String(req.query.assignedTeamId)
      const limit = clamp(Number(req.query.limit) || 50, 1, 200)
      let rows: any[] = await (Conversation as any).findAll({ where, limit } as any).catch(() => [])
      const q = req.query.q ? String(req.query.q).toLowerCase() : ''
      if (q) rows = rows.filter((r) => (r.title || '').toLowerCase().includes(q))
      rows.sort((a, b) =>
        new Date(b.lastMessageAt || b.updatedAt || 0).getTime() -
        new Date(a.lastMessageAt || a.updatedAt || 0).getTime(),
      )
      res.json(rows)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/conversations/:id', async (req: Request, res: Response) => {
    try {
      const conv: any = await (Conversation as any).findById(req.params.id).catch(() => null)
      if (!conv) return res.status(404).json({ ok: false, error: 'Conversation not found' })
      res.json(conv)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.patch('/conversations/:id', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const patch: Record<string, any> = {}
      for (const k of [
        'stage', 'assignedTeamId', 'assignedUserId', 'priority', 'labels',
        'snoozedUntil', 'aiAgentCode', 'intent', 'resolution', 'title',
      ]) if (k in body) patch[k] = body[k]
      if (body.stage === 'resolved') {
        patch.resolvedAt = new Date().toISOString()
      }
      await (Conversation as any).update(req.params.id, patch)
      const updated: any = await (Conversation as any).findById(req.params.id)
      res.json(updated)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/conversations/:id/messages', async (req: Request, res: Response) => {
    try {
      const limit = clamp(Number(req.query.limit) || 100, 1, 500)
      let rows: any[] = await (Message as any).findAll({
        where: { conversationId: req.params.id }, limit,
      } as any).catch(() => [])
      rows.sort((a, b) =>
        new Date(a.createdAt || a.sentAt || 0).getTime() -
        new Date(b.createdAt || b.sentAt || 0).getTime(),
      )
      // Mark all inbound as read on fetch.
      try {
        await (Conversation as any).update(req.params.id, { unreadCount: 0 })
      } catch { /* tolerate */ }
      res.json(rows)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/conversations/:id/messages', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const draft: any = await (Message as any).create({
        conversationId: req.params.id,
        direction: 'out',
        authorType: body.authorType ?? 'user',
        authorId: body.authorId,
        authorDisplay: body.authorDisplay,
        body: body.body ?? '',
        bodyHtml: body.bodyHtml,
        attachments: body.attachments,
        status: body.send ? 'sending' : 'drafted',
      })
      if (body.send) {
        const result = await OutboxDispatcher.send(draft.id, { skipApproval: !!body.skipApproval })
        return res.json({ message: draft, dispatch: result })
      }
      res.json({ message: draft })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/messages/:id/send', async (req: Request, res: Response) => {
    try {
      const result = await OutboxDispatcher.send(req.params.id, { skipApproval: true })
      res.json(result)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/messages/:id/retry', async (req: Request, res: Response) => {
    try {
      await (Message as any).update(req.params.id, { status: 'drafted', failedAt: null, failureReason: null })
      const result = await OutboxDispatcher.send(req.params.id, { skipApproval: true })
      res.json(result)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}

function clamp(n: number, min: number, max: number): number {
  if (Number.isNaN(n)) return min
  return Math.max(min, Math.min(max, n))
}
