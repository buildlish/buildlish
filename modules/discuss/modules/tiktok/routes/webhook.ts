import type { Request, Response, RouterType } from '@buildlish/core'
import { Router } from '@buildlish/core'
import * as crypto from 'crypto'
import { Channel, InboxRouter, AdapterRegistry, DeliveryTracker } from '@buildlish/module-discuss'
import { TikTokConnection } from '../models/TikTokConnection.model'

/**
 * TikTok webhook — single POST endpoint per channel. When a
 * `webhookSecret` is configured we verify the signature header
 * before processing. Always 200 so TikTok doesn't retry a poisoned
 * payload.
 */
export function createTikTokWebhookRouter(): RouterType {
  const router = Router()

  router.post('/webhook/:channelCode', async (req: Request, res: Response) => {
    try {
      const channelCode = String(req.params.channelCode)
      const channel = await fetchChannel(channelCode)
      if (!channel) return res.status(200).json({ ok: false, error: 'channel not found' })
      const conn = await resolveConnection(channel.id)

      if (conn?.webhookSecret) {
        const sig = String(req.headers['tiktok-signature'] ?? req.headers['x-tt-signature'] ?? '')
        const raw = (req as any).rawBody ?? JSON.stringify(req.body)
        if (!verifySignature(sig, conn.webhookSecret, raw)) {
          // eslint-disable-next-line no-console
          console.warn('[tiktok webhook] signature mismatch — dropping')
          return res.status(200).json({ ok: false, error: 'bad signature' })
        }
      }

      const adapter = AdapterRegistry.get('tiktok')
      if (!adapter) return res.status(200).json({ ok: false, error: 'adapter missing' })

      await adapter.handleWebhook(req as any, {
        channel,
        onInbound: async (msg) => { await InboxRouter.receive(msg) },
        onDelivery: async (update) => { await DeliveryTracker.apply(update) },
      })
      return res.status(200).json({ ok: true })
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error('[tiktok webhook] failed:', err)
      return res.status(200).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}

async function fetchChannel(channelCode: string): Promise<any | null> {
  const rows: any[] = await (Channel as any).findAll({
    where: { code: channelCode, isActive: true }, limit: 1,
  } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}

async function resolveConnection(channelId: string): Promise<any | null> {
  const rows: any[] = await (TikTokConnection as any).findAll({
    where: { channelId, isActive: true }, limit: 1,
  } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}

function verifySignature(header: string, secret: string, rawBody: string): boolean {
  if (!header) return false
  const computed = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  const provided = header.includes('=') ? header.split('=').pop()!.toLowerCase() : header.toLowerCase()
  if (provided.length !== computed.length) return false
  try {
    return crypto.timingSafeEqual(Buffer.from(provided, 'hex'), Buffer.from(computed, 'hex'))
  } catch {
    return false
  }
}
