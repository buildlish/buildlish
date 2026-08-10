import type { Request, Response, RouterType } from '@buildlish/core'
import { Router } from '@buildlish/core'
import * as crypto from 'crypto'
import { Channel, InboxRouter } from '@buildlish/module-discuss'
import { ApiChannelConnection } from '../models/ApiChannelConnection.model'

/**
 * Generic API channel ingestion — Chatwoot's Channel::Api surface.
 * Any external system can push messages in:
 *
 *   POST /api/channels/:identifier/messages
 *     { externalConversationId, externalMessageId?, authorExternalId,
 *       authorDisplay?, body?, attachments? }
 *
 * When the channel sets `hmacToken` (and especially `hmacMandatory`)
 * the request must carry `X-Discuss-Signature: sha256=<hmac>` over
 * the raw body.
 */
export function createApiChannelRouter(): RouterType {
  const router = Router()

  router.post('/channels/:identifier/messages', async (req: Request, res: Response) => {
    try {
      const { connection, channel } = await resolve(String(req.params.identifier))
      if (!connection || !channel) return res.status(404).json({ ok: false, error: 'channel not found' })

      if (connection.hmacToken) {
        const sig = String(req.headers['x-discuss-signature'] ?? '')
        const raw = (req as any).rawBody ?? JSON.stringify(req.body)
        const ok = verify(sig, connection.hmacToken, raw)
        if (!ok && connection.hmacMandatory) return res.status(401).json({ ok: false, error: 'bad signature' })
      }

      const b = (req.body ?? {}) as Record<string, any>
      if (!b.externalConversationId || !b.authorExternalId) {
        return res.status(400).json({ ok: false, error: 'externalConversationId and authorExternalId are required' })
      }

      const result = await InboxRouter.receive({
        channelCode: channel.code,
        externalConversationId: String(b.externalConversationId),
        externalMessageId: String(b.externalMessageId ?? `${b.externalConversationId}:${Date.now()}`),
        authorExternalId: String(b.authorExternalId),
        authorDisplay: b.authorDisplay,
        authorAvatarUrl: b.authorAvatarUrl,
        body: b.body,
        bodyHtml: b.bodyHtml,
        attachments: Array.isArray(b.attachments) ? b.attachments : undefined,
        receivedAt: b.receivedAt || new Date().toISOString(),
      })
      if (!result) return res.status(500).json({ ok: false, error: 'ingest failed' })
      return res.status(201).json({ ok: true, ...result })
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error('[api channel] ingest failed:', err)
      return res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}

async function resolve(identifier: string): Promise<{ connection: any | null; channel: any | null }> {
  const conns: any[] = await (ApiChannelConnection as any).findAll({ where: { identifier, isActive: true }, limit: 1 } as any).catch(() => [])
  const connection = Array.isArray(conns) && conns.length > 0 ? conns[0] : null
  if (!connection) return { connection: null, channel: null }
  const channel = await (Channel as any).findById(connection.channelId).catch(() => null)
  return { connection, channel }
}

function verify(header: string, secret: string, rawBody: string): boolean {
  if (!header || !header.startsWith('sha256=')) return false
  const expected = header.slice(7).toLowerCase()
  const computed = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  if (expected.length !== computed.length) return false
  try { return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(computed, 'hex')) } catch { return false }
}
