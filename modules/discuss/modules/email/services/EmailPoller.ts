import { Channel, InboxRouter } from '@buildlish/module-discuss'
import { EmailAdapter } from './EmailAdapter'

/**
 * EmailPoller — drives IMAP polling for every active email channel.
 *
 * Email has no webhook, so we pull. `pollAll()` walks the active
 * email channels and runs the adapter's `poll()` for each, routing
 * any new mail through the InboxRouter.
 *
 * Multi-tenant note: in a multi-tenant deployment this should be
 * invoked per-tenant by the cron/scheduler module (so row scoping
 * applies). The built-in interval below is a single-tenant / dev
 * convenience; set `DISCUSS_EMAIL_POLL=off` to disable it and drive
 * polling from cron instead.
 */
export class EmailPoller {
  private static timer: any = null

  static start(intervalMs = 60_000): void {
    if (this.timer) return
    if (process.env.DISCUSS_EMAIL_POLL === 'off') return
    this.timer = setInterval(() => { void this.pollAll() }, intervalMs)
    // Don't keep the process alive just for polling.
    if (typeof this.timer?.unref === 'function') this.timer.unref()
  }

  static stop(): void {
    if (this.timer) { clearInterval(this.timer); this.timer = null }
  }

  static async pollAll(): Promise<void> {
    try {
      const channels: any[] = await (Channel as any).findAll({
        where: { kind: 'email', isActive: true }, limit: 500,
      } as any).catch(() => [])
      for (const channel of channels) {
        if (channel.adapter && channel.adapter !== EmailAdapter.code) continue
        try {
          await EmailAdapter.poll?.(channel, {
            channel,
            onInbound: async (msg) => { await InboxRouter.receive(msg) },
          } as any)
        } catch (err) {
          // eslint-disable-next-line no-console
          console.error(`[email] poll failed for channel ${channel.code}:`, err)
        }
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[email] pollAll failed:', err)
    }
  }
}
