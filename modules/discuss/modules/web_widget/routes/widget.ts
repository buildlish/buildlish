import type { Request, Response, RouterType } from '@buildlish/core'
import { Router } from '@buildlish/core'
import { Channel, Conversation, Message, InboxRouter } from '@buildlish/module-discuss'
import { WebWidgetConnection } from '../models/WebWidgetConnection.model'
import { renderWidgetScript } from './embed'

/**
 * Website widget API — the visitor-facing surface.
 *
 *   GET  /api/widget/:token/config        widget appearance + greeting
 *   GET  /api/widget/:token/widget.js     the embeddable loader script
 *   POST /api/widget/:token/messages      visitor sends a message
 *   GET  /api/widget/:token/messages      poll the thread (?session=)
 *
 * CORS is gated by the connection's `allowedOrigins`. A visitor is
 * identified by a client-generated `session` id (persisted in the
 * page's localStorage) which becomes the conversation's externalId.
 */
export function createWidgetRouter(): RouterType {
  const router = Router()

  // Reflect/allow origins per token.
  const applyCors = async (req: Request, res: Response): Promise<any | null> => {
    const conn = await resolveConn(String(req.params.token))
    const origin = String(req.headers.origin ?? '')
    const allowed: string[] = Array.isArray(conn?.allowedOrigins) ? conn.allowedOrigins : []
    const ok = !!conn && (allowed.includes('*') || (origin && allowed.includes(origin)))
    if (ok) {
      res.setHeader('Access-Control-Allow-Origin', allowed.includes('*') ? '*' : origin)
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS')
    }
    return ok ? conn : null
  }

  router.options('/widget/:token/*', async (req: Request, res: Response) => {
    await applyCors(req, res); res.status(204).end()
  })

  router.get('/widget/:token/widget.js', async (req: Request, res: Response) => {
    const conn = await resolveConn(String(req.params.token))
    if (!conn) return res.status(404).type('application/javascript').send('// unknown widget token')
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.type('application/javascript').send(renderWidgetScript(conn, baseUrl(req)))
  })

  router.get('/widget/:token/config', async (req: Request, res: Response) => {
    const conn = await applyCors(req, res)
    if (!conn) return res.status(403).json({ ok: false, error: 'origin not allowed' })
    res.json({
      ok: true,
      websiteToken: conn.websiteToken,
      widgetColor: conn.widgetColor,
      welcomeTitle: conn.welcomeTitle,
      welcomeTagline: conn.welcomeTagline,
      launcherTitle: conn.launcherTitle,
      position: conn.position,
      preChatForm: conn.preChatForm ?? null,
      greeting: conn.greeting ?? null,
    })
  })

  router.post('/widget/:token/messages', async (req: Request, res: Response) => {
    const conn = await applyCors(req, res)
    if (!conn) return res.status(403).json({ ok: false, error: 'origin not allowed' })
    const channel = await (Channel as any).findById(conn.channelId).catch(() => null)
    if (!channel) return res.status(404).json({ ok: false, error: 'channel not found' })

    const b = (req.body ?? {}) as Record<string, any>
    const session = String(b.session ?? '')
    if (!session || !b.body) return res.status(400).json({ ok: false, error: 'session and body are required' })

    const result = await InboxRouter.receive({
      channelCode: channel.code,
      externalConversationId: session,
      externalMessageId: `${session}:${Date.now()}`,
      authorExternalId: b.email || session,
      authorDisplay: b.name,
      body: String(b.body),
      receivedAt: new Date().toISOString(),
    })
    if (!result) return res.status(500).json({ ok: false, error: 'send failed' })
    res.status(201).json({ ok: true, ...result })
  })

  router.get('/widget/:token/messages', async (req: Request, res: Response) => {
    const conn = await applyCors(req, res)
    if (!conn) return res.status(403).json({ ok: false, error: 'origin not allowed' })
    const session = String(req.query.session ?? '')
    if (!session) return res.status(400).json({ ok: false, error: 'session required' })

    const convs: any[] = await (Conversation as any).findAll({
      where: { channelId: conn.channelId, externalId: session }, limit: 1,
    } as any).catch(() => [])
    const conv = Array.isArray(convs) && convs.length > 0 ? convs[0] : null
    if (!conv) return res.json({ ok: true, conversationId: null, messages: [] })

    const msgs: any[] = await (Message as any).findAll({
      where: { conversationId: conv.id }, limit: 200,
    } as any).catch(() => [])
    // Only surface what a visitor should see (no private notes / drafts).
    const visible = msgs
      .filter((m) => m.direction === 'in' || ['sent', 'delivered', 'read'].includes(m.status))
      .sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime())
      .map((m) => ({ id: m.id, direction: m.direction, body: m.body, at: m.sentAt || m.createdAt }))
    res.json({ ok: true, conversationId: conv.id, messages: visible })
  })

  return router
}

async function resolveConn(token: string): Promise<any | null> {
  const rows: any[] = await (WebWidgetConnection as any).findAll({ where: { websiteToken: token, isActive: true }, limit: 1 } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}

function baseUrl(req: Request): string {
  const proto = String(req.headers['x-forwarded-proto'] ?? (req as any).protocol ?? 'https')
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '')
  return `${proto}://${host}`
}
