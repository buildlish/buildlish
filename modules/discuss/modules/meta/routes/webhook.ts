import type { Request, Response, RouterType } from '@buildlish/core'
import { Router } from '@buildlish/core'
import { Channel, InboxRouter, AdapterRegistry, DeliveryTracker } from '@buildlish/module-discuss'
import { MetaConnection } from '../models/MetaConnection.model'
import { MetaGraphClient } from '../services/MetaGraphClient'

/**
 * Shared Meta webhook factory — Messenger, Instagram, and Facebook
 * each mount this with their own adapter code at their own path
 * (`/api/messenger/webhook/:channelCode`, etc.). The two-phase
 * Meta contract is identical across the family:
 *
 *   GET  → echo hub.challenge when hub.verify_token matches.
 *   POST → verify X-Hub-Signature-256, then hand the body to the
 *          registered adapter, which normalises and routes through
 *          the InboxRouter (and DeliveryTracker for receipts).
 *
 * Always 200 on POST so Meta doesn't retry a poisoned payload.
 */
export function createMetaWebhookRouter(adapterCode: string): RouterType {
  const router = Router()

  router.get('/webhook/:channelCode', async (req: Request, res: Response) => {
    try {
      const conn = await resolveConnection(String(req.params.channelCode))
      if (!conn) return res.status(404).send('channel not found')
      const challenge = MetaGraphClient.verifyHandshake(req.query, conn.webhookVerifyToken || '')
      if (challenge === null) return res.status(403).send('verify token mismatch')
      return res.status(200).type('text/plain').send(challenge)
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error(`[${adapterCode} webhook GET] failed:`, err)
      return res.status(500).send('error')
    }
  })

  router.post('/webhook/:channelCode', async (req: Request, res: Response) => {
    try {
      const channelCode = String(req.params.channelCode)
      const conn = await resolveConnection(channelCode)
      if (!conn) return res.status(200).json({ ok: false, error: 'channel not found' })

      if (conn.appSecret) {
        const sig = String(req.headers['x-hub-signature-256'] ?? '')
        const raw = (req as any).rawBody ?? JSON.stringify(req.body)
        if (!MetaGraphClient.verifySignature(sig, conn.appSecret, raw)) {
          // eslint-disable-next-line no-console
          console.warn(`[${adapterCode} webhook POST] signature mismatch — dropping`)
          return res.status(200).json({ ok: false, error: 'bad signature' })
        }
      }

      const channel = await fetchChannel(channelCode)
      const adapter = AdapterRegistry.get(adapterCode)
      if (!channel || !adapter) return res.status(200).json({ ok: false, error: 'channel or adapter missing' })

      await adapter.handleWebhook(req as any, {
        channel,
        onInbound: async (msg) => { await InboxRouter.receive(msg) },
        onDelivery: async (update) => { await DeliveryTracker.apply(update) },
      })
      return res.status(200).json({ ok: true })
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error(`[${adapterCode} webhook POST] failed:`, err)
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

async function resolveConnection(channelCode: string): Promise<any | null> {
  const channel = await fetchChannel(channelCode)
  if (!channel) return null
  const rows: any[] = await (MetaConnection as any).findAll({
    where: { channelId: channel.id, isActive: true }, limit: 1,
  } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}
