import type { Request, Response, RouterType } from '@buildlish/core'
import { Router } from '@buildlish/core'
import { Channel, InboxRouter, AdapterRegistry, DeliveryTracker } from '@buildlish/module-discuss'

/**
 * Twilio webhook — one endpoint per channel handling BOTH inbound
 * messages and status callbacks (the adapter tells them apart).
 * Twilio sends application/x-www-form-urlencoded, so the host must
 * have urlencoded body parsing enabled (it does, globally).
 *
 * Note: X-Twilio-Signature validation requires reconstructing the
 * exact public callback URL + sorted params; left as a hardening
 * follow-up since it depends on the deployment's proxy setup.
 * Twilio replies with TwiML 200 — we send an empty <Response/>.
 */
export function createTwilioWebhookRouter(): RouterType {
  const router = Router()

  router.post('/webhook/:channelCode', async (req: Request, res: Response) => {
    try {
      const channel = await fetchChannel(String(req.params.channelCode))
      if (!channel) { res.status(200).type('text/xml').send('<Response/>'); return }
      const adapter = AdapterRegistry.get('twilio')
      if (!adapter) { res.status(200).type('text/xml').send('<Response/>'); return }
      await adapter.handleWebhook(req as any, {
        channel,
        onInbound: async (msg) => { await InboxRouter.receive(msg) },
        onDelivery: async (update) => { await DeliveryTracker.apply(update) },
      })
      res.status(200).type('text/xml').send('<Response/>')
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error('[twilio webhook] failed:', err)
      res.status(200).type('text/xml').send('<Response/>')
    }
  })

  return router
}

async function fetchChannel(code: string): Promise<any | null> {
  const rows: any[] = await (Channel as any).findAll({ where: { code, isActive: true }, limit: 1 } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}
