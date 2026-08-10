import type { Request, Response, NextFunction } from '@buildlish/core'
import { ModelRegistry } from '@buildlish/core'

/**
 * storefrontGate — middleware applied to every /store/* request.
 *
 * Responsibilities:
 *   1. Resolve a SalesChannel from the X-Channel header or
 *      ?channel= query param. Defaults to the first online
 *      channel if neither set (dev convenience).
 *   2. CORS: allow the channel's `domain` field as Origin; reject
 *      mismatches. Production reverse-proxies should layer their
 *      own CORS too.
 *   3. Rate-limit: simple in-memory window — 60 req/min/IP.
 *   4. Attach `req.salesChannel` for downstream handlers.
 *
 * Inspired by Medusa's publishable-API-key middleware but uses
 * the channel domain as the trust boundary instead of a key —
 * easier setup for SMB merchants (no key management) at the
 * cost of slightly weaker isolation between channels.
 */
const WINDOW_MS = 60_000
const WINDOW_CAP = 60
const counters = new Map<string, { count: number; resetAt: number }>()

export interface StorefrontRequest extends Request {
  salesChannel?: any
}

export async function storefrontGate(req: StorefrontRequest, res: Response, next: NextFunction): Promise<void> {
  // Rate limit per IP.
  const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || (req as any).ip || 'unknown'
  const now = Date.now()
  const entry = counters.get(ip)
  if (!entry || entry.resetAt < now) {
    counters.set(ip, { count: 1, resetAt: now + WINDOW_MS })
  } else {
    entry.count++
    if (entry.count > WINDOW_CAP) {
      res.status(429).json({ ok: false, error: 'Too many requests' })
      return
    }
  }

  // Resolve channel.
  const channelCode = String(req.headers['x-channel'] || (req.query as any)?.channel || '').trim()
  const Channel: any = ModelRegistry.get('commerce_sales_channels')
  if (!Channel) {
    res.status(503).json({ ok: false, error: 'commerce.sales_channels not loaded' })
    return
  }
  let channel: any = null
  if (channelCode) {
    const rows: any[] = await Channel.findAll({
      where: { code: channelCode, isActive: true }, limit: 1,
    }).catch(() => [])
    channel = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
  }
  if (!channel) {
    // Dev fallback — pick the first active online channel.
    const rows: any[] = await Channel.findAll({
      where: { kind: 'online', isActive: true }, limit: 1,
    }).catch(() => [])
    channel = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
  }
  if (!channel) {
    res.status(404).json({ ok: false, error: 'No sales channel configured' })
    return
  }

  // CORS — allow the channel's configured domain. In dev, allow
  // anything to keep `localhost:3001` storefronts working.
  const origin = String(req.headers.origin || '')
  const allowed = channel.domain && origin.includes(channel.domain.replace(/^https?:\/\//, ''))
  const isDev = process.env.NODE_ENV !== 'production'
  if (origin) {
    if (allowed || isDev) {
      res.setHeader('Access-Control-Allow-Origin', origin)
      res.setHeader('Access-Control-Allow-Credentials', 'true')
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS')
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,X-Channel,X-Cart-Token')
      if (req.method === 'OPTIONS') {
        res.status(204).end()
        return
      }
    } else if (!isDev) {
      res.status(403).json({ ok: false, error: 'Origin not allowed for this channel' })
      return
    }
  }

  req.salesChannel = channel
  next()
}
