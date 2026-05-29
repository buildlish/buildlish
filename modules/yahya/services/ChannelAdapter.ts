import type { YahyaChannel } from '../models/YahyaChannel.model'

/**
 * ChannelAdapter — the contract every messaging platform plug-in
 * implements.
 *
 * Adapters live behind a registry keyed by the value of
 * `YahyaChannel.platform`. New platforms are added by writing one
 * adapter and registering it — no router changes required.
 *
 * Adapter responsibilities:
 *
 *   - verifySignature(): authenticate an inbound webhook *before*
 *     anything else looks at the body. Returning false is a 401 from
 *     the route layer; identity resolution never sees an unverified
 *     payload.
 *
 *   - parseInbound(): translate the platform's wire shape into the
 *     channel-agnostic InboundEnvelope the router consumes.
 *
 *   - sendMessage(): post an outbound message; returns the platform
 *     id so the YahyaMessage row can store it for dedupe.
 *
 *   - postApprovalPrompt() / verifyApprovalReply(): render the YES /
 *     NO prompt for an approval-gated tool call, and recognise the
 *     reply that confirms it. Per-platform because the rendering
 *     differs (Slack uses Block Kit, WhatsApp uses interactive
 *     buttons, email uses one-time-link tokens, etc.).
 */

export interface InboundEnvelope {
  /** Platform-assigned message id. Used to dedupe webhook retries. */
  externalMessageId: string
  /** The peer the message arrived from (Slack channel id, WhatsApp phone, etc.). */
  peerRef: string
  /** Platform user id of the sender — fed into YahyaIdentity lookup. */
  fromExternalId: string
  /** Optional display name for UX; never used for identity decisions. */
  fromDisplayName?: string

  /** Plain-text body (best-effort flattening of structured content). */
  body: string
  /** Original platform payload for adapters that want full fidelity. */
  raw?: any

  /** Reply context — when the inbound message is itself a reply to one
   *  we sent (e.g. confirming an approval). */
  inReplyToExternalId?: string
}

export interface OutboundMessage {
  /** Channel-agnostic body. Adapters render this into the platform's shape. */
  body: string
  /** Optional structured blocks; adapters that don't support them flatten to text. */
  blocks?: any
  /** Posting context — adapters use this to thread replies correctly. */
  inReplyToExternalId?: string
}

export interface ApprovalPromptInput {
  tool: string
  args: Record<string, any>
  /** Token the user must include in their reply to confirm. */
  approvalToken: string
  /** Human-readable explanation of what will happen if approved. */
  rationale: string
}

export interface ChannelAdapter {
  readonly platform: string

  verifySignature(channel: YahyaChannel, headers: Record<string, string>, rawBody: string): Promise<boolean>
  parseInbound(channel: YahyaChannel, payload: any): Promise<InboundEnvelope[]>
  sendMessage(channel: YahyaChannel, peerRef: string, message: OutboundMessage): Promise<{ externalId: string }>
  postApprovalPrompt(channel: YahyaChannel, peerRef: string, input: ApprovalPromptInput): Promise<{ externalId: string }>
  /** Returns the matching approval token if `inboundBody` is a confirm reply, else null. */
  verifyApprovalReply(envelope: InboundEnvelope): string | null
}

/**
 * Process-wide registry. AdapterRegistry.register() is called by
 * YahyaModule.initialize() with the built-in adapters; third-party
 * modules can add more.
 */
export class AdapterRegistry {
  private static byPlatform = new Map<string, ChannelAdapter>()

  static register(adapter: ChannelAdapter): void {
    this.byPlatform.set(adapter.platform, adapter)
  }

  static get(platform: string): ChannelAdapter | undefined {
    return this.byPlatform.get(platform)
  }

  static list(): ChannelAdapter[] {
    return Array.from(this.byPlatform.values())
  }
}
