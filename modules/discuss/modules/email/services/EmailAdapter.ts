import type {
  ChannelAdapter, NormalizedDelivery, NormalizedInbound, PollContext,
} from '@buildlish/module-discuss'
import { EmailConnection } from '../models/EmailConnection.model'

/**
 * EmailAdapter — first-class email over IMAP (inbound) + SMTP
 * (outbound). Unlike push channels there is no webhook: the
 * EmailModule runs a poll loop that calls `poll()` per active
 * mailbox on its interval.
 *
 * `imapflow` (read) and `nodemailer` (send) are imported lazily so
 * the submodule still loads when they aren't installed — poll/send
 * then fail with a clear, actionable message instead of crashing
 * boot.
 *
 * Threading: conversations key on the sender's email address, so a
 * customer's whole correspondence collapses into one thread (and
 * ContactResolver unifies them by email across channels).
 */
export const EmailAdapter: ChannelAdapter = {
  code: 'email_imap',
  displayName: 'Email (IMAP / SMTP)',
  kinds: ['email'],
  capabilities: {
    send_text: true, send_media: true, buttons: false,
    reactions: false, threads: true, read_receipts: false, typing_indicator: false,
  },

  // No push webhook for IMAP mailboxes.
  async handleWebhook(): Promise<void> { /* not used — see poll() */ },

  async poll(channel: any, ctx: PollContext): Promise<void> {
    const conn = await resolveConnection(channel.id)
    if (!conn?.imapHost || !conn?.imapUser) return

    // @ts-ignore — optional dep
    const mod = await import('imapflow').catch(() => null)
    if (!mod) {
      // eslint-disable-next-line no-console
      console.warn('[email] imapflow not installed — cannot poll. Run: pnpm add imapflow mailparser')
      return
    }
    const { ImapFlow } = mod as any
    const client = new ImapFlow({
      host: conn.imapHost,
      port: conn.imapPort || 993,
      secure: conn.imapTls !== false,
      auth: { user: conn.imapUser, pass: conn.imapPassword },
      logger: false,
    })

    let highestUid = conn.lastUid || 0
    try {
      await client.connect()
      const lock = await client.getMailboxLock('INBOX')
      try {
        // Fetch messages with UID greater than the last we ingested.
        const range = `${(conn.lastUid || 0) + 1}:*`
        // @ts-ignore — async iterator
        for await (const msg of client.fetch(range, { uid: true, envelope: true, source: true })) {
          if (msg.uid <= (conn.lastUid || 0)) continue
          const inbound = await normalizeEmail(channel.code, msg)
          if (inbound) await ctx.onInbound(inbound)
          if (msg.uid > highestUid) highestUid = msg.uid
        }
      } finally {
        lock.release()
      }
      if (highestUid > (conn.lastUid || 0)) {
        await (EmailConnection as any).update(conn.id, { lastUid: highestUid }).catch(() => null)
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[email] poll failed:', err)
    } finally {
      try { await client.logout() } catch { /* ignore */ }
    }
  },

  async send(channel: any, conversation: any, message: any): Promise<NormalizedDelivery> {
    try {
      const conn = await resolveConnection(channel.id)
      if (!conn?.smtpHost || !conn?.fromAddress) {
        return { externalMessageId: '', status: 'failed', failureReason: 'SMTP host / from address missing' }
      }
      // @ts-ignore — optional dep
      const nodemailer = await import('nodemailer').catch(() => null)
      if (!nodemailer) {
        return { externalMessageId: '', status: 'failed', failureReason: 'nodemailer not installed — run: pnpm add nodemailer' }
      }
      const transport = (nodemailer as any).createTransport({
        host: conn.smtpHost,
        port: conn.smtpPort || 587,
        secure: !!conn.smtpSecure,
        auth: conn.smtpUser ? { user: conn.smtpUser, pass: conn.smtpPassword } : undefined,
      })
      const meta: any = message?.metadata ?? {}
      const info = await transport.sendMail({
        from: conn.fromName ? `"${conn.fromName}" <${conn.fromAddress}>` : conn.fromAddress,
        to: conversation.externalId,
        subject: conversation.title || meta.subject || 'Re: your message',
        text: message.body || '',
        html: message.bodyHtml || undefined,
        inReplyTo: meta.inReplyTo,
        references: meta.references,
      })
      return { externalMessageId: String(info?.messageId ?? ''), status: 'sent', sentAt: new Date().toISOString() }
    } catch (err: any) {
      return { externalMessageId: '', status: 'failed', failureReason: err?.message || String(err) }
    }
  },

  setupSchema() {
    return {
      fields: [
        { key: 'imapHost', label: 'IMAP host', type: 'string', required: true },
        { key: 'imapPort', label: 'IMAP port', type: 'number', required: false },
        { key: 'imapUser', label: 'IMAP user', type: 'string', required: true },
        { key: 'imapPassword', label: 'IMAP password', type: 'secret', required: true },
        { key: 'smtpHost', label: 'SMTP host', type: 'string', required: true },
        { key: 'smtpPort', label: 'SMTP port', type: 'number', required: false },
        { key: 'smtpUser', label: 'SMTP user', type: 'string', required: false },
        { key: 'smtpPassword', label: 'SMTP password', type: 'secret', required: false },
        { key: 'fromAddress', label: 'From address', type: 'string', required: true },
        { key: 'fromName', label: 'From name', type: 'string', required: false },
      ],
    }
  },
}

async function normalizeEmail(channelCode: string, msg: any): Promise<NormalizedInbound | null> {
  const env = msg.envelope ?? {}
  const fromAddr = env.from?.[0]
  const fromEmail = fromAddr ? `${fromAddr.address}` : undefined
  if (!fromEmail) return null

  // Parse the raw source for body + html when mailparser is present.
  let text: string | undefined
  let html: string | undefined
  if (msg.source) {
    // @ts-ignore — optional dep
    const mp = await import('mailparser').catch(() => null)
    if (mp) {
      const parsed: any = await (mp as any).simpleParser(msg.source).catch(() => null)
      text = parsed?.text
      html = parsed?.html || undefined
    }
  }

  return {
    channelCode,
    externalConversationId: fromEmail.toLowerCase(),   // thread by sender
    externalMessageId: String(env.messageId || `uid:${msg.uid}`),
    authorExternalId: fromEmail.toLowerCase(),
    authorDisplay: fromAddr?.name || fromEmail,
    body: text || env.subject,
    bodyHtml: html,
    receivedAt: new Date(env.date || Date.now()).toISOString(),
    raw: { uid: msg.uid, envelope: env },
  }
}

async function resolveConnection(channelId: string): Promise<any | null> {
  const rows: any[] = await (EmailConnection as any).findAll({ where: { channelId, isActive: true }, limit: 1 } as any).catch(() => [])
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
}
