import { WhatsAppConversationWindow } from '../models/WhatsAppConversationWindow.model'
import { Message } from '@buildlish/module-discuss'

/**
 * WindowTracker — manages the per-conversation 24-hour Customer
 * Service Window.
 *
 * The window OPENS on every inbound from the contact. It STAYS
 * OPEN for 24 hours after the most recent inbound. Outside the
 * window, ONLY approved templates can be sent (Meta rejects
 * freeform text). Inside the window, freeform text is fine.
 *
 * UI surfaces:
 *   • Inbox header — "Window closes in 4h 23m" or "Window closed"
 *   • Composer     — auto-flips to template-picker mode when closed
 *   • Agent skill  — `whatsapp.template_pick` consults this and
 *                     pivots to a template when the window is shut
 *
 * The expiry field is materialised + indexed so a cron can flip
 * `isOpen` from true → false in bulk without per-row math.
 */
export class WindowTracker {
  /** Anchor a new lastInbound timestamp on the conversation's
   *  window row. Creates the row if missing. Sets expiresAt to
   *  receivedAt + 24h. */
  static async refreshOnInbound(input: {
    channelId: string
    waId: string
    /** conversationId is preferred; if missing we look it up by
     *  (channelId, externalConversationId=waId). */
    conversationId?: string
    receivedAt: string
  }): Promise<void> {
    try {
      let convId = input.conversationId
      if (!convId) {
        // Lazy lookup — typically the InboxRouter has just upserted
        // the conversation right before we run, but we don't take
        // it as a hard dep.
        const { Conversation } = await import('@buildlish/module-discuss')
        const rows: any[] = await (Conversation as any).findAll({
          where: { channelId: input.channelId, externalId: input.waId }, limit: 1,
        } as any).catch(() => [])
        if (!Array.isArray(rows) || rows.length === 0) return
        convId = rows[0].id
      }

      const expiresAt = new Date(Date.parse(input.receivedAt) + 24 * 60 * 60 * 1000).toISOString()
      const existing: any[] = await (WhatsAppConversationWindow as any).findAll({
        where: { conversationId: convId }, limit: 1,
      } as any).catch(() => [])
      if (Array.isArray(existing) && existing.length > 0) {
        await (WhatsAppConversationWindow as any).update(existing[0].id, {
          lastInboundAt: input.receivedAt,
          expiresAt,
          isOpen: true,
        })
      } else {
        await (WhatsAppConversationWindow as any).create({
          conversationId: convId,
          lastInboundAt: input.receivedAt,
          expiresAt,
          isOpen: true,
          billingCategory: 'service',
        })
      }
    } catch {
      /* tolerate */
    }
  }

  /** Read the current window row. Returns null when none exists. */
  static async getWindow(conversationId: string): Promise<any | null> {
    const rows: any[] = await (WhatsAppConversationWindow as any).findAll({
      where: { conversationId }, limit: 1,
    } as any).catch(() => [])
    if (!Array.isArray(rows) || rows.length === 0) return null
    const w = rows[0]
    // Recompute `isOpen` on read — cheaper than running a cron just
    // for this, and avoids stale flags right after expiry.
    const open = w.expiresAt ? Date.parse(w.expiresAt) > Date.now() : false
    if (open !== w.isOpen) {
      await (WhatsAppConversationWindow as any).update(w.id, { isOpen: open }).catch(() => null)
      w.isOpen = open
    }
    return w
  }

  /**
   * Capture billing context Meta reports in a status callback.
   * Maps externalMessageId → conversationId → window row.
   */
  static async attachBillingContext(input: {
    externalMessageId: string
    metaConversationId: string
    billingCategory: string
  }): Promise<void> {
    try {
      const rows: any[] = await (Message as any).findAll({
        where: { externalId: input.externalMessageId }, limit: 1,
      } as any).catch(() => [])
      if (!Array.isArray(rows) || rows.length === 0) return
      const msg = rows[0]
      const windows: any[] = await (WhatsAppConversationWindow as any).findAll({
        where: { conversationId: msg.conversationId }, limit: 1,
      } as any).catch(() => [])
      if (!Array.isArray(windows) || windows.length === 0) return
      await (WhatsAppConversationWindow as any).update(windows[0].id, {
        metaConversationId: input.metaConversationId,
        billingCategory: input.billingCategory,
      })
    } catch {
      /* tolerate */
    }
  }

  /** UI helper: human-readable "Window closes in X" string. */
  static formatTimeLeft(window: any | null): string {
    if (!window || !window.expiresAt) return 'No window — never messaged us'
    const ms = Date.parse(window.expiresAt) - Date.now()
    if (ms <= 0) return 'Window closed — template required'
    const h = Math.floor(ms / 3_600_000)
    const m = Math.floor((ms % 3_600_000) / 60_000)
    return `Window: ${h}h ${m}m left`
  }
}
