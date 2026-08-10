import type { Request, Response, RouterType } from '@buildlish/core'

import { ChannelKindRegistry } from '../services/ChannelKindRegistry'
import { Channel } from '../models/Channel.model'
import { Router } from "@buildlish/core";

/**
 * Channel kind + connection-state routes.
 *
 *   GET  /api/discuss/kinds                  marketplace catalog
 *   GET  /api/discuss/kinds/:code            single kind manifest
 *   POST /api/discuss/channels/:id/verify    re-run connection check
 *   POST /api/discuss/channels/:id/pause     pause outbound
 *   POST /api/discuss/channels/:id/resume    resume outbound
 *
 * The verify endpoint runs whatever check the adapter exposes —
 * for WhatsApp, that's a HEAD on the phone-number endpoint with
 * the access token; for Composio, ping the connection-status
 * endpoint. Result lands in `connectionStatus` +
 * `connectionMessage`.
 */
export function createKindsRouter(): RouterType {
  const router = Router()

  router.get('/kinds', async (req: Request, res: Response) => {
    try {
      const category = req.query.category ? String(req.query.category) : undefined
      const kinds = category
        ? ChannelKindRegistry.byCategory(category as any)
        : ChannelKindRegistry.all()
      res.json(kinds)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.get('/kinds/:code', async (req: Request, res: Response) => {
    const kind = ChannelKindRegistry.get(String(req.params.code))
    if (!kind) return res.status(404).json({ ok: false, error: `Unknown kind "${req.params.code}"` })
    res.json(kind)
  })

  router.post('/channels/:id/verify', async (req: Request, res: Response) => {
    try {
      const ch: any = await (Channel as any).findById(req.params.id).catch(() => null)
      if (!ch) return res.status(404).json({ ok: false, error: 'Channel not found' })

      await (Channel as any).update(ch.id, {
        connectionStatus: 'verifying',
        connectionCheckedAt: new Date().toISOString(),
      })

      // Adapter-specific verification. Defaults to a "config has
      // the required keys" check when the adapter doesn't expose
      // a verify hook — better than nothing for custom_webhook.
      const verdict = await verifyChannel(ch)
      await (Channel as any).update(ch.id, {
        connectionStatus: verdict.ok ? 'connected' : 'error',
        connectionMessage: verdict.message ?? null,
        connectionCheckedAt: new Date().toISOString(),
      })
      res.json(verdict)
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/channels/:id/pause', async (req: Request, res: Response) => {
    try {
      await (Channel as any).update(req.params.id, { connectionStatus: 'paused' })
      res.json({ ok: true })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  router.post('/channels/:id/resume', async (req: Request, res: Response) => {
    try {
      await (Channel as any).update(req.params.id, { connectionStatus: 'connected' })
      res.json({ ok: true })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}

/**
 * Verify a channel's connection. Today we just sanity-check that
 * the adapter's required setup fields are present — the more
 * thorough adapter-specific health-check belongs in the adapter
 * itself (a future `adapter.verify(channel)` hook). The dispatcher
 * already surfaces real send failures via `connectionMessage` on
 * the next outbound, so this gives same-day UX without forcing
 * every adapter to implement verify right now.
 */
async function verifyChannel(channel: any): Promise<{ ok: boolean; message?: string }> {
  const kind = ChannelKindRegistry.get(channel.kind)
  if (!kind) return { ok: false, message: `No kind manifest for "${channel.kind}"` }
  const adapter = kind.adapters.find((a) => a.code === channel.adapter)
  if (!adapter) return { ok: false, message: `Adapter "${channel.adapter}" not on kind "${channel.kind}"` }
  const cfg: any = channel.config ?? {}
  for (const f of adapter.setupFields) {
    if (f.required && (cfg[f.key] == null || cfg[f.key] === '')) {
      return { ok: false, message: `Missing required setup field: ${f.label}` }
    }
  }
  return { ok: true, message: 'Config looks complete. Live health-check pending.' }
}
