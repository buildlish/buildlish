import type { Channel as ChannelRow } from '../models/Channel.model'
import type { Conversation as ConversationRow } from '../models/Conversation.model'
import type { Message as MessageRow } from '../models/Message.model'

/**
 * AdapterRegistry — the surface every transport plugs into.
 *
 * One adapter per (code) — registered at module init. Channels
 * reference adapters by `channel.adapter` string; the dispatcher
 * resolves to the adapter implementation at send time.
 *
 * Adapters are LIGHTWEIGHT — they own the wire protocol, not
 * routing or storage. They:
 *   • Receive: parse inbound payload → NormalizedInbound
 *   • Send:    take a Message draft + Channel config → external
 *              message id + delivery state
 *   • Poll:    (optional) pull conversations for adapters without
 *              push (e.g. IMAP)
 *
 * The InboxRouter consumes NormalizedInbound and writes
 * Conversation/Message rows; adapters never touch the DB
 * directly. Same for outbound: OutboxDispatcher prepares the
 * payload, calls the adapter, and persists the delivery state
 * the adapter reports.
 *
 * Capabilities surface to the UI so it can hide buttons that
 * wouldn't work (no inline buttons on plain SMS, etc.).
 */
export interface NormalizedInbound {
  channelCode: string
  externalConversationId: string
  externalMessageId: string
  authorExternalId: string
  authorDisplay?: string
  authorAvatarUrl?: string
  body?: string
  bodyHtml?: string
  attachments?: Array<{ url: string; mime: string; size?: number; name?: string }>
  quotedExternalMessageId?: string
  receivedAt: string
  /** Adapter-specific raw payload, kept for debugging. */
  raw?: any
}

export interface NormalizedDelivery {
  externalMessageId: string
  status: 'sending' | 'sent' | 'delivered' | 'read' | 'failed'
  sentAt?: string
  deliveredAt?: string
  failureReason?: string
}

export interface ChannelCapabilities {
  send_text: boolean
  send_media?: boolean
  buttons?: boolean
  reactions?: boolean
  threads?: boolean
  read_receipts?: boolean
  typing_indicator?: boolean
}

export interface ChannelAdapter {
  code: string
  /** Human-readable name shown in the channel-add wizard. */
  displayName: string
  /** Which kind(s) of channel this adapter can back. */
  kinds: string[]
  capabilities: ChannelCapabilities

  /**
   * Handle a raw webhook payload. Adapters MUST be idempotent on
   * `externalMessageId` so re-deliveries don't duplicate. The
   * adapter normalizes and calls the provided `onInbound` so the
   * router stores. Returning here means "consumed".
   */
  handleWebhook(req: any, ctx: WebhookContext): Promise<void>

  /**
   * Send an outbound message. Returns the adapter's id for it
   * (so callbacks can update state) plus an initial delivery
   * status.
   */
  send(channel: ChannelRow, conversation: ConversationRow, message: MessageRow): Promise<NormalizedDelivery>

  /** Optional poll loop for adapters without push (e.g. IMAP). */
  poll?(channel: ChannelRow, ctx: PollContext): Promise<void>

  /** Optional channel-add wizard config — drives the form UI when
   *  the user adds a new instance of this adapter. */
  setupSchema?(): { fields: Array<{ key: string; label: string; type: string; required?: boolean }> }
}

export interface WebhookContext {
  channel: ChannelRow
  onInbound: (msg: NormalizedInbound) => Promise<void>
  onDelivery?: (update: NormalizedDelivery) => Promise<void>
}

export interface PollContext {
  channel: ChannelRow
  onInbound: (msg: NormalizedInbound) => Promise<void>
}

/**
 * Static registry. Adapters call `AdapterRegistry.register()` at
 * module init time; routes look them up by `channel.adapter`.
 */
export class AdapterRegistry {
  private static byCode = new Map<string, ChannelAdapter>()

  static register(adapter: ChannelAdapter): void {
    const existing = this.byCode.get(adapter.code)
    if (existing) {
      // Hot-reload guard: if the new adapter's *shape* (kinds +
      // capabilities) is identical to what's already registered,
      // skip the noisy log. Only loud when something actually
      // changed — that's the case worth investigating in dev.
      const sameShape =
        JSON.stringify(existing.kinds) === JSON.stringify(adapter.kinds) &&
        JSON.stringify(existing.capabilities) === JSON.stringify(adapter.capabilities)
      if (!sameShape) {
        // eslint-disable-next-line no-console
        console.warn(`[AdapterRegistry] adapter "${adapter.code}" re-registered with new shape — last write wins`)
      }
    }
    this.byCode.set(adapter.code, adapter)
  }

  static get(code: string): ChannelAdapter | null {
    return this.byCode.get(code) ?? null
  }

  static all(): ChannelAdapter[] {
    return Array.from(this.byCode.values())
  }

  static forKind(kind: string): ChannelAdapter[] {
    return this.all().filter((a) => a.kinds.includes(kind))
  }
}
