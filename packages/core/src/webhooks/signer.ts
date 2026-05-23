import { createHmac, timingSafeEqual } from 'crypto'

/**
 * Webhook signature format (Stripe-style):
 *
 *   X-Webhook-Signature: t=<unixSeconds>,v1=<hex hmac-sha256>
 *
 * The HMAC payload is `${timestamp}.${body}` so receivers can defend
 * against replay by rejecting timestamps outside a tolerance window.
 */

export interface SignedPayload {
  timestamp: number
  body: string
  signature: string
  header: string
}

export function signPayload(body: string, secret: string, timestamp?: number): SignedPayload {
  const ts = timestamp ?? Math.floor(Date.now() / 1000)
  const mac = createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex')
  return {
    timestamp: ts,
    body,
    signature: mac,
    header: `t=${ts},v1=${mac}`,
  }
}

/**
 * Verify an incoming signed payload. Use on the receiver side.
 *
 *   const ok = verifySignature(rawBody, req.header('X-Webhook-Signature'), secret)
 */
export function verifySignature(
  body: string,
  header: string | undefined,
  secret: string,
  toleranceSeconds = 300,
): boolean {
  if (!header) return false
  const parts = Object.fromEntries(
    header.split(',').map((p) => {
      const idx = p.indexOf('=')
      return idx === -1 ? [p, ''] : [p.slice(0, idx).trim(), p.slice(idx + 1).trim()]
    }),
  ) as Record<string, string>

  const ts = parseInt(parts.t || '', 10)
  const sig = parts.v1
  if (!ts || !sig) return false

  if (Math.abs(Math.floor(Date.now() / 1000) - ts) > toleranceSeconds) return false

  const expected = createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex')
  const a = Buffer.from(expected, 'hex')
  const b = Buffer.from(sig, 'hex')
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}
