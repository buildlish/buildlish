import type { Request, Response, RouterType } from '@buildlish/core'
import * as crypto from 'crypto'

import { Channel, InboxRouter, AdapterRegistry } from '@buildlish/module-discuss'
import { WhatsAppPhoneNumber } from '../models/WhatsAppPhoneNumber.model'
import { Router } from "@buildlish/core";

/**
 * Meta-style two-phase webhook for WhatsApp Cloud API.
 *
 *   GET  /api/whatsapp/webhook/:channelCode
 *       Meta's hub-challenge handshake. Echo `hub.challenge` back
 *       ONLY when `hub.verify_token` matches the channel's stored
 *       webhookVerifyToken.
 *
 *   POST /api/whatsapp/webhook/:channelCode
 *       Inbound messages + status updates. We:
 *         1. Verify X-Hub-Signature-256 against the channel's
 *            appSecret (hard skip on mismatch)
 *         2. Look up the channel by code
 *         3. Find the registered WhatsApp adapter
 *         4. Hand off via adapter.handleWebhook → InboxRouter
 *
 * Both routes always return 200 — Meta retries on non-2xx, and
 * we don't want a poisoned payload to cause infinite re-deliveries.
 * Internal errors land in logs instead.
 */
export function createWebhookRouter(): RouterType {
  const router = Router()

  // ── GET hub challenge ────────────────────────────────────────
  router.get('/webhook/:channelCode', async (req: Request, res: Response) => {
    try {
      const mode = String(req.query['hub.mode'] ?? '')
      const token = String(req.query['hub.verify_token'] ?? '')
      const challenge = String(req.query['hub.challenge'] ?? '')

      if (mode !== 'subscribe' || !token) {
        return res.status(403).send('forbidden')
      }
      const phone = await resolvePhoneByChannelCode(String(req.params.channelCode))
      if (!phone) return res.status(404).send('channel not found')
      if (phone.webhookVerifyToken !== token) {
        return res.status(403).send('verify token mismatch')
      }
      // Meta wants the raw challenge string back.
      res.status(200).type('text/plain').send(challenge)
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error('[whatsapp webhook GET] failed:', err)
      res.status(500).send('error')
    }
  })

  // ── POST inbound + status callbacks ──────────────────────────
  router.post('/webhook/:channelCode', async (req: Request, res: Response) => {
    try {
      const channelCode = String(req.params.channelCode)
      const phone = await resolvePhoneByChannelCode(channelCode)
      if (!phone) return res.status(200).json({ ok: false, error: 'channel not found' })

      // Signature verification — only enforced when appSecret is set.
      if (phone.appSecret) {
        const signature = String(req.headers['x-hub-signature-256'] ?? '')
        if (!verifySignature(signature, phone.appSecret, (req as any).rawBody ?? JSON.stringify(req.body))) {
          // eslint-disable-next-line no-console
          console.warn('[whatsapp webhook POST] X-Hub-Signature mismatch — dropping payload')
          return res.status(200).json({ ok: false, error: 'bad signature' })
        }
      }

      const channel = await fetchChannel(channelCode)
      const adapter = AdapterRegistry.get('whatsapp_meta')
      if (!channel || !adapter) {
        return res.status(200).json({ ok: false, error: 'channel or adapter missing' })
      }

      await adapter.handleWebhook(req as any, {
        channel,
        onInbound: async (msg) => { await InboxRouter.receive(msg) },
        onDelivery: async (update) => {
          // Update the corresponding Message row's status. We don't
          // bother with a service for this — it's a single targeted
          // update by externalId.
          try {
            const { Message } = await import('@buildlish/module-discuss')
            const rows: any[] = await (Message as any).findAll({
              where: { externalId: update.externalMessageId }, limit: 1,
            } as any).catch(() => [])
            const msg = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
            if (msg) {
              await (Message as any).update(msg.id, {
                status: update.status,
                sentAt: update.sentAt || msg.sentAt,
                deliveredAt: update.deliveredAt || msg.deliveredAt,
                failedAt: update.status === 'failed' ? new Date().toISOString() : msg.failedAt,
                failureReason: update.failureReason || msg.failureReason,
              })
            }
          } catch { /* tolerate */ }
        },
      })

      res.status(200).json({ ok: true })
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error('[whatsapp webhook POST] failed:', err)
      res.status(200).json({ ok: false, error: err?.message || String(err) })
    }
  })

  return router
}

// ── helpers ────────────────────────────────────────────────────────

async function resolvePhoneByChannelCode(channelCode: string): Promise<any | null> {
  const channel = await fetchChannel(channelCode)
  if (!channel) return null
  const rows: any[] = await (WhatsAppPhoneNumber as any).findAll({
    where: { channelId: channel.id, isActive: true }, limit: 1,
  } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}

async function fetchChannel(channelCode: string): Promise<any | null> {
  const rows: any[] = await (Channel as any).findAll({
    where: { code: channelCode, isActive: true }, limit: 1,
  } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}

/**
 * Verify X-Hub-Signature-256. Meta computes
 *   sha256 = HMAC-SHA256(app_secret, raw_body)
 * and sends it as `sha256=<hex>`.
 */
function verifySignature(header: string, appSecret: string, rawBody: string): boolean {
  if (!header || !header.startsWith('sha256=')) return false
  const expected = header.slice(7).toLowerCase()
  const computed = crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex')
  // Timing-safe compare.
  if (expected.length !== computed.length) return false
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(computed, 'hex'))
  } catch {
    return false
  }
}
