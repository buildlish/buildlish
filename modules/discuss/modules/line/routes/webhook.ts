import type { Request, Response, RouterType } from '@buildlish/core'
import { Router } from '@buildlish/core'
import * as crypto from 'crypto'
import { Channel, InboxRouter, AdapterRegistry } from '@buildlish/module-discuss'
import { LineConnection } from '../models/LineConnection.model'

/**
 * LINE webhook — verifies `X-Line-Signature`, which is
 * base64( HMAC-SHA256(channelSecret, rawBody) ). Always 200 so LINE
 * doesn't disable the endpoint on a transient error.
 */
export function createLineWebhookRouter(): RouterType {
  const router = Router()

  router.post('/webhook/:channelCode', async (req: Request, res: Response) => {
    try {
      const channel = await fetchChannel(String(req.params.channelCode))
      if (!channel) return res.status(200).json({ ok: false, error: 'channel not found' })
      const conn = await resolveConnection(channel.id)
      if (conn?.channelSecret) {
        const sig = String(req.headers['x-line-signature'] ?? '')
        const raw = (req as any).rawBody ?? JSON.stringify(req.body)
        const expected = crypto.createHmac('sha256', conn.channelSecret).update(raw).digest('base64')
        if (sig !== expected) return res.status(200).json({ ok: false, error: 'bad signature' })
      }
      const adapter = AdapterRegistry.get('line')
      if (!adapter) return res.status(200).json({ ok: false, error: 'adapter missing' })
      await adapter.handleWebhook(req as any, {
        channel,
        onInbound: async (msg) => { await InboxRouter.receive(msg) },
      })
      return res.status(200).json({ ok: true })
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error('[line webhook] failed:', err)
      return res.status(200).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}

async function fetchChannel(code: string): Promise<any | null> {
  const rows: any[] = await (Channel as any).findAll({ where: { code, isActive: true }, limit: 1 } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}

async function resolveConnection(channelId: string): Promise<any | null> {
  const rows: any[] = await (LineConnection as any).findAll({ where: { channelId, isActive: true }, limit: 1 } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}
