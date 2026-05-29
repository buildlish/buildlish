import crypto from 'crypto'
import type { YahyaChannel } from '../../models/YahyaChannel.model'
import type {
  ChannelAdapter,
  InboundEnvelope,
  OutboundMessage,
  ApprovalPromptInput,
} from '../ChannelAdapter'

/**
 * SlackAdapter — Slack Events API integration.
 *
 * What's implemented here is the security-critical surface:
 *   - signature verification (Slack signs every request with HMAC
 *     SHA256 over `v0:{timestamp}:{rawBody}` keyed on signingSecret)
 *   - timestamp freshness check (rejects replays older than 5 min)
 *   - parsing the `message` event into our envelope shape
 *
 * Actual API egress (chat.postMessage, etc.) is left as a thin
 * scaffold — wiring it requires a token-decryption call into the
 * ai module's crypto layer, which belongs in the migration that
 * replaces this stub. The shape is correct and the contract is
 * stable, so the rest of the harness can be wired against it today.
 */
export class SlackAdapter implements ChannelAdapter {
  readonly platform = 'slack'

  async verifySignature(
    channel: YahyaChannel,
    headers: Record<string, string>,
    rawBody: string,
  ): Promise<boolean> {
    const signingSecret = (channel as any).signingSecret
    if (!signingSecret) return false

    const ts = headers['x-slack-request-timestamp']
    const sig = headers['x-slack-signature']
    if (!ts || !sig) return false

    // Replay protection.
    const now = Math.floor(Date.now() / 1000)
    if (Math.abs(now - Number(ts)) > 300) return false

    const base = `v0:${ts}:${rawBody}`
    const expected = 'v0=' + crypto.createHmac('sha256', signingSecret).update(base).digest('hex')
    try {
      return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
    } catch {
      return false
    }
  }

  async parseInbound(_channel: YahyaChannel, payload: any): Promise<InboundEnvelope[]> {
    // Slack URL verification handshake — return empty so the route
    // layer responds with the challenge separately.
    if (payload?.type === 'url_verification') return []

    const event = payload?.event
    if (!event) return []

    // Only handle direct message events for now. App-mentions and
    // thread replies follow the same shape but with extra metadata.
    if (event.type !== 'message') return []
    if (event.bot_id || event.subtype) return [] // ignore bot echoes and edits/deletes

    return [{
      externalMessageId: String(event.client_msg_id || event.ts || ''),
      peerRef: String(event.channel || ''),
      fromExternalId: String(event.user || ''),
      body: String(event.text || ''),
      raw: event,
      inReplyToExternalId: event.thread_ts || undefined,
    }]
  }

  async sendMessage(
    _channel: YahyaChannel,
    _peerRef: string,
    _message: OutboundMessage,
  ): Promise<{ externalId: string }> {
    // Real implementation calls https://slack.com/api/chat.postMessage
    // with the decrypted bot token. Deferred to the migration that
    // wires AdapterRegistry to the credential layer in the ai module.
    return { externalId: 'pending-implementation' }
  }

  async postApprovalPrompt(
    _channel: YahyaChannel,
    _peerRef: string,
    _input: ApprovalPromptInput,
  ): Promise<{ externalId: string }> {
    return { externalId: 'pending-implementation' }
  }

  verifyApprovalReply(envelope: InboundEnvelope): string | null {
    // Convention v0: a reply of `YES <token>` confirms the approval.
    // Real implementation will also accept Block Kit button payloads.
    const match = envelope.body.trim().match(/^YES\s+([A-Za-z0-9_-]{8,})/i)
    return match ? (match[1] ?? null) : null
  }
}
