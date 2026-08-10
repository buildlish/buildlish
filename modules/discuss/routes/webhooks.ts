import type { Request, Response, RouterType } from '@buildlish/core'
import { Router } from '@buildlish/core'

import { Channel } from '../models/Channel.model'
import { AdapterRegistry } from '../services/AdapterRegistry'
import { InboxRouter } from '../services/InboxRouter'
import { DeliveryTracker } from '../services/DeliveryTracker'

/**
 * POST /api/discuss/webhook/:adapterCode
 *
 * Single webhook entry per adapter. The body is opaque to us —
 * the adapter knows how to parse it. We pass control to the
 * adapter and hand it `onInbound`, which routes through the
 * InboxRouter. Adapters MUST be idempotent on the adapter-side
 * externalMessageId so re-delivery doesn't dupe.
 *
 * For the Composio adapter, the channel is selected via the
 * `?channel=<code>` query param (Composio fans out to one URL
 * across multiple connected accounts).
 *
 * Returns 200 to acknowledge receipt — adapters that prefer the
 * webhook NOT be retried should fail closed BEFORE responding,
 * not by 4xx-ing afterward.
 */
export function createWebhooksRouter(): RouterType {
  const router = Router()

  router.post('/webhook/:adapterCode', async (req: Request, res: Response) => {
    try {
      const adapterCode = String(req.params.adapterCode)
      const adapter = AdapterRegistry.get(adapterCode)
      if (!adapter) return res.status(404).json({ ok: false, error: `Unknown adapter "${adapterCode}"` })

      // Resolve the target channel. For composio we use `?channel`;
      // for adapters that own a single channel, we look it up by
      // the adapter code (most channels have a 1:1 with adapter).
      const channelCode = String(req.query.channel ?? '')
      let channel: any = null
      if (channelCode) {
        const rows: any[] = await (Channel as any).findAll({
          where: { code: channelCode, isActive: true }, limit: 1,
        } as any).catch(() => [])
        channel = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
      }
      if (!channel) {
        const rows: any[] = await (Channel as any).findAll({
          where: { adapter: adapterCode, isActive: true }, limit: 1,
        } as any).catch(() => [])
        channel = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
      }
      if (!channel) return res.status(404).json({ ok: false, error: 'No matching channel' })

      await adapter.handleWebhook(req as any, {
        channel,
        onInbound: async (msg) => { await InboxRouter.receive(msg) },
        // Status callbacks (delivered / read / failed) thread back
        // into the Message status pipeline so agents see real state.
        onDelivery: async (update) => { await DeliveryTracker.apply(update) },
      })

      res.status(200).json({ ok: true })
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error('[discuss webhook] failed:', err)
      // Still 200 so the platform doesn't keep retrying a poisoned
      // payload. We capture the error in logs.
      res.status(200).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}
