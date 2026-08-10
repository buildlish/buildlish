import * as crypto from 'crypto'

/**
 * MetaGraphClient — the one place that talks to the Meta Graph API.
 *
 * Shared by every Meta child adapter (Messenger, Instagram,
 * Facebook). Holds nothing platform-specific beyond the Graph
 * version; callers pass the page access token + the endpoint they
 * need. Keeping HTTP in one place means retries, error shaping,
 * and version bumps happen once.
 */

const GRAPH_VERSION = 'v21.0'
const GRAPH_BASE = `https://graph.facebook.com/${GRAPH_VERSION}`

export interface GraphSendResult {
  ok: boolean
  externalMessageId?: string
  error?: string
}

export class MetaGraphClient {
  /**
   * Send a Messenger/Instagram message via the Page's `/me/messages`
   * endpoint (Send API). `recipientId` is the PSID (Messenger) or
   * IGSID (Instagram).
   */
  static async sendMessage(
    pageAccessToken: string,
    recipientId: string,
    message: Record<string, any>,
    opts: { messagingType?: string; tag?: string } = {},
  ): Promise<GraphSendResult> {
    const body: Record<string, any> = {
      recipient: { id: recipientId },
      message,
      messaging_type: opts.messagingType || 'RESPONSE',
    }
    if (opts.tag) body.tag = opts.tag
    return this.post(`${GRAPH_BASE}/me/messages`, pageAccessToken, body, (j) => j?.message_id)
  }

  /**
   * Reply to a Facebook Page feed comment via `/{commentId}/comments`.
   * Returns the new comment id as the external message id.
   */
  static async replyToComment(
    pageAccessToken: string,
    commentId: string,
    message: string,
  ): Promise<GraphSendResult> {
    return this.post(`${GRAPH_BASE}/${commentId}/comments`, pageAccessToken, { message }, (j) => j?.id)
  }

  /** Publish a private reply to a Page comment (Messenger thread). */
  static async privateReply(
    pageAccessToken: string,
    commentId: string,
    message: string,
  ): Promise<GraphSendResult> {
    const body = { recipient: { comment_id: commentId }, message: { text: message } }
    return this.post(`${GRAPH_BASE}/me/messages`, pageAccessToken, body, (j) => j?.message_id)
  }

  /** Resolve a sender's profile (name + avatar) for thread display. */
  static async getUserProfile(
    pageAccessToken: string,
    userId: string,
    fields = 'name,profile_pic',
  ): Promise<{ name?: string; avatarUrl?: string } | null> {
    try {
      const url = `${GRAPH_BASE}/${userId}?fields=${encodeURIComponent(fields)}&access_token=${encodeURIComponent(pageAccessToken)}`
      const res = await fetch(url)
      const json: any = await res.json().catch(() => null)
      if (!res.ok || !json) return null
      return { name: json.name, avatarUrl: json.profile_pic }
    } catch {
      return null
    }
  }

  // ── webhook security (shared across the Meta family) ──────────

  /** GET hub.challenge handshake. Returns the challenge string to
   *  echo, or null when the verify token doesn't match. */
  static verifyHandshake(query: any, expectedToken: string): string | null {
    const mode = String(query?.['hub.mode'] ?? '')
    const token = String(query?.['hub.verify_token'] ?? '')
    const challenge = String(query?.['hub.challenge'] ?? '')
    if (mode === 'subscribe' && token && token === expectedToken) return challenge
    return null
  }

  /** Verify `X-Hub-Signature-256: sha256=<hex>` over the raw body. */
  static verifySignature(header: string, appSecret: string, rawBody: string): boolean {
    if (!header || !header.startsWith('sha256=')) return false
    const expected = header.slice(7).toLowerCase()
    const computed = crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex')
    if (expected.length !== computed.length) return false
    try {
      return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(computed, 'hex'))
    } catch {
      return false
    }
  }

  private static async post(
    url: string,
    token: string,
    body: Record<string, any>,
    pickId: (json: any) => string | undefined,
  ): Promise<GraphSendResult> {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const json: any = await res.json().catch(() => null)
      if (!res.ok) return { ok: false, error: json?.error?.message || `Graph HTTP ${res.status}` }
      return { ok: true, externalMessageId: pickId(json) || '' }
    } catch (err: any) {
      return { ok: false, error: err?.message || String(err) }
    }
  }
}
