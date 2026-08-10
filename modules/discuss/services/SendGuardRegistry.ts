import type { Channel as ChannelRow } from '../models/Channel.model'
import type { Conversation as ConversationRow } from '../models/Conversation.model'
import type { Message as MessageRow } from '../models/Message.model'

/**
 * SendGuardRegistry — pre-send policy checks the OutboxDispatcher
 * runs before handing a message to an adapter.
 *
 * Same inversion as AdapterRegistry: Discuss core can't import the
 * WhatsApp submodule (the dep points the other way), but the
 * submodule needs to BLOCK free-text sends outside WhatsApp's 24h
 * Customer Service Window. So the submodule registers a guard at
 * boot; the dispatcher just runs whatever guards are registered.
 *
 * A guard inspects (channel, conversation, message) and returns a
 * verdict. The FIRST guard to deny wins — the dispatcher marks the
 * message `failed` with the guard's reason instead of sending, so
 * the agent sees "needs a template" rather than a silent drop.
 *
 * Guards are keyed by channel kind so a WhatsApp guard never runs
 * on a Slack message. A guard with `kinds: ['*']` runs everywhere.
 */

export interface SendVerdict {
  allow: boolean
  /** Shown verbatim to the agent when allow=false. */
  reason?: string
  /** Optional structured hint the UI can act on, e.g.
   *  `{ requireTemplate: true }` to flip the composer to template mode. */
  hint?: Record<string, any>
}

export interface SendGuard {
  code: string
  /** Channel kinds this guard applies to. `['*']` = all. */
  kinds: string[]
  check(channel: ChannelRow, conversation: ConversationRow, message: MessageRow): Promise<SendVerdict>
}

export class SendGuardRegistry {
  private static guards = new Map<string, SendGuard>()

  static register(guard: SendGuard): void {
    this.guards.set(guard.code, guard)
  }

  static forKind(kind: string): SendGuard[] {
    return Array.from(this.guards.values()).filter((g) => g.kinds.includes('*') || g.kinds.includes(kind))
  }

  /** Run every applicable guard; first denial wins. */
  static async evaluate(channel: any, conversation: any, message: any): Promise<SendVerdict> {
    for (const guard of this.forKind(channel?.kind)) {
      try {
        const verdict = await guard.check(channel, conversation, message)
        if (verdict && verdict.allow === false) return verdict
      } catch (err) {
        // A throwing guard must not silently let the send through —
        // fail closed with a visible reason.
        // eslint-disable-next-line no-console
        console.error(`[SendGuard:${guard.code}] threw — blocking send:`, err)
        return { allow: false, reason: `send blocked by guard "${guard.code}"` }
      }
    }
    return { allow: true }
  }
}
