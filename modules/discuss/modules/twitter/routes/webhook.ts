import type { Request, Response, RouterType } from '@buildlish/core'
import { Router } from '@buildlish/core'
import * as crypto from 'crypto'
import { Channel, InboxRouter, AdapterRegistry } from '@buildlish/module-discuss'
import { TwitterConnection } from '../models/TwitterConnection.model'

/**
 * X / Twitter Account Activity webhook.
 *
 *   GET  → CRC challenge: respond with
 *          base64( HMAC-SHA256(apiSecret, crc_token) ) as
 *          `response_token`.
 *   POST → activity events handed to the adapter.
 */
export function createTwitterWebhookRouter(): RouterType {
  const router = Router()

  router.get('/webhook/:channelCode', async (req: Request, res: Response) => {
    try {
      const conn = await resolveConn(String(req.params.channelCode))
      const crcToken = String(req.query.crc_token ?? '')
      if (!conn?.apiSecret || !crcToken) return res.status(400).json({ error: 'missing crc_token or secret' })
      const token = crypto.createHmac('sha256', conn.apiSecret).update(crcToken).digest('base64')
      return res.status(200).json({ response_token: `sha256=${token}` })
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error('[twitter webhook GET] failed:', err)
      return res.status(500).json({ error: 'error' })
    }
  })

  router.post('/webhook/:channelCode', async (req: Request, res: Response) => {
    try {
      const channel = await fetchChannel(String(req.params.channelCode))
      if (!channel) return res.status(200).json({ ok: false, error: 'channel not found' })
      const adapter = AdapterRegistry.get('twitter')
      if (!adapter) return res.status(200).json({ ok: false, error: 'adapter missing' })
      await adapter.handleWebhook(req as any, {
        channel,
        onInbound: async (msg) => { await InboxRouter.receive(msg) },
      })
      return res.status(200).json({ ok: true })
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error('[twitter webhook POST] failed:', err)
      return res.status(200).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}

async function fetchChannel(code: string): Promise<any | null> {
  const rows: any[] = await (Channel as any).findAll({ where: { code, isActive: true }, limit: 1 } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}

async function resolveConn(code: string): Promise<any | null> {
  const channel = await fetchChannel(code)
  if (!channel) return null
  const rows: any[] = await (TwitterConnection as any).findAll({ where: { channelId: channel.id, isActive: true }, limit: 1 } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}
