import type { Request, Response, RouterType } from '@buildlish/core'
import { Router } from '@buildlish/core'
import { Channel, InboxRouter, AdapterRegistry } from '@buildlish/module-discuss'
import { TelegramConnection } from '../models/TelegramConnection.model'

/**
 * Telegram webhook — Telegram POSTs each Update here. When a secret
 * token is configured we require it in the
 * `X-Telegram-Bot-Api-Secret-Token` header (Telegram echoes the
 * value we set via setWebhook). Always 200.
 */
export function createTelegramWebhookRouter(): RouterType {
  const router = Router()

  router.post('/webhook/:channelCode', async (req: Request, res: Response) => {
    try {
      const channel = await fetchChannel(String(req.params.channelCode))
      if (!channel) return res.status(200).json({ ok: false, error: 'channel not found' })
      const conn = await resolveConnection(channel.id)
      if (conn?.secretToken) {
        const got = String(req.headers['x-telegram-bot-api-secret-token'] ?? '')
        if (got !== conn.secretToken) return res.status(200).json({ ok: false, error: 'bad secret token' })
      }
      const adapter = AdapterRegistry.get('telegram_bot')
      if (!adapter) return res.status(200).json({ ok: false, error: 'adapter missing' })
      await adapter.handleWebhook(req as any, {
        channel,
        onInbound: async (msg) => { await InboxRouter.receive(msg) },
      })
      return res.status(200).json({ ok: true })
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error('[telegram webhook] failed:', err)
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
  const rows: any[] = await (TelegramConnection as any).findAll({ where: { channelId, isActive: true }, limit: 1 } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}
