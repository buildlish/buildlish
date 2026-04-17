import { ModelRegistry, logger, db } from '@buildlish/core'
import { EmailSender } from './EmailSender'
import { SmsSender } from './SmsSender'
import { PushSender } from './PushSender'

export type NotifyChannel = 'in_app' | 'email' | 'sms' | 'push'

export interface SendOptions {
  /** Template code (e.g., 'system_welcome', 'crm_lead_assigned') */
  template: string
  /** User IDs to notify */
  recipients: string[]
  /** Variables for template interpolation */
  context?: Record<string, any>
  /** Override template channels */
  channels?: NotifyChannel[]
  /** Link notification to a record */
  model?: string
  recordId?: string
  /** Override notification type for in-app */
  type?: 'info' | 'success' | 'warning' | 'error' | 'system'
  /** Extra metadata */
  metadata?: Record<string, any>
}

interface TemplateRecord {
  id: string
  code: string
  name: string
  subject: string
  body: string
  channels: NotifyChannel[]
  category: string
  module: string
  metadata: Record<string, any>
}

interface PreferenceRecord {
  userId: string
  category: string
  channelInApp: boolean
  channelEmail: boolean
  channelSms: boolean
  channelPush: boolean
}

const CHANNEL_PREF_MAP: Record<NotifyChannel, keyof PreferenceRecord> = {
  in_app: 'channelInApp',
  email: 'channelEmail',
  sms: 'channelSms',
  push: 'channelPush',
}

/**
 * NotifyService — unified multi-channel notification gateway.
 *
 * Any module can call `NotifyService.send()` with a template code and recipients.
 * The service resolves the template, checks user preferences, dispatches to channels,
 * and logs every delivery attempt.
 */
export class NotifyService {
  private static templateCache = new Map<string, TemplateRecord>()

  /**
   * Send a notification via configured channels.
   */
  static async send(options: SendOptions): Promise<{ sent: number; failed: number }> {
    let sent = 0
    let failed = 0

    // 1. Resolve template
    const template = await this.getTemplate(options.template)
    if (!template) {
      logger.warn(`NotifyService: Template "${options.template}" not found — skipping`)
      return { sent: 0, failed: 0 }
    }

    // 2. Determine channels
    const channels = options.channels || template.channels || ['in_app']

    // 3. Render content
    const subject = this.render(template.subject || '', options.context || {})
    const body = this.render(template.body || '', options.context || {})

    // 4. Resolve user details for email/sms
    const users = await this.resolveUsers(options.recipients)

    // 5. Load preferences for all recipients at once
    const preferences = await this.getPreferences(options.recipients, template.category || 'system')

    // 6. Dispatch to each recipient × channel
    for (const userId of options.recipients) {
      const user = users.get(userId)
      const pref = preferences.get(userId)

      for (const channel of channels) {
        // Check user preference
        if (pref) {
          const prefKey = CHANNEL_PREF_MAP[channel]
          if (prefKey && pref[prefKey] === false) {
            logger.debug(`NotifyService: User ${userId} opted out of ${channel} for ${template.category}`)
            continue
          }
        }

        try {
          await this.dispatch({
            channel,
            userId,
            userEmail: user?.email,
            userPhone: user?.phone,
            subject,
            body,
            type: options.type || 'info',
            model: options.model,
            recordId: options.recordId,
            metadata: options.metadata,
            templateCode: template.code,
          })
          sent++

          await this.logDelivery({
            templateCode: template.code,
            channel,
            recipientId: userId,
            recipientAddress: channel === 'email' ? user?.email : channel === 'sms' ? user?.phone : undefined,
            subject,
            body: body.substring(0, 1000),
            status: 'sent',
            model: options.model,
            recordId: options.recordId,
            metadata: options.metadata,
          })
        } catch (err: any) {
          failed++
          logger.error(`NotifyService: Failed to send ${channel} to ${userId}: ${err.message}`)

          await this.logDelivery({
            templateCode: template.code,
            channel,
            recipientId: userId,
            recipientAddress: channel === 'email' ? user?.email : channel === 'sms' ? user?.phone : undefined,
            subject,
            body: body.substring(0, 1000),
            status: 'failed',
            error: err.message,
            model: options.model,
            recordId: options.recordId,
            metadata: options.metadata,
          })
        }
      }
    }

    return { sent, failed }
  }

  /**
   * Send a quick notification without a template — just provide content directly.
   */
  static async sendDirect(options: {
    recipients: string[]
    channels: NotifyChannel[]
    subject: string
    body: string
    type?: 'info' | 'success' | 'warning' | 'error' | 'system'
    model?: string
    recordId?: string
    metadata?: Record<string, any>
  }): Promise<{ sent: number; failed: number }> {
    let sent = 0
    let failed = 0

    const users = await this.resolveUsers(options.recipients)

    for (const userId of options.recipients) {
      const user = users.get(userId)

      for (const channel of options.channels) {
        try {
          await this.dispatch({
            channel,
            userId,
            userEmail: user?.email,
            userPhone: user?.phone,
            subject: options.subject,
            body: options.body,
            type: options.type || 'info',
            model: options.model,
            recordId: options.recordId,
            metadata: options.metadata,
          })
          sent++

          await this.logDelivery({
            channel,
            recipientId: userId,
            recipientAddress: channel === 'email' ? user?.email : undefined,
            subject: options.subject,
            body: options.body.substring(0, 1000),
            status: 'sent',
            model: options.model,
            recordId: options.recordId,
          })
        } catch (err: any) {
          failed++
          logger.error(`NotifyService: Direct send ${channel} to ${userId} failed: ${err.message}`)

          await this.logDelivery({
            channel,
            recipientId: userId,
            subject: options.subject,
            body: options.body.substring(0, 1000),
            status: 'failed',
            error: err.message,
            model: options.model,
            recordId: options.recordId,
          })
        }
      }
    }

    return { sent, failed }
  }

  // ─── Channel Dispatchers ───────────────────────────────────

  private static async dispatch(opts: {
    channel: NotifyChannel
    userId: string
    userEmail?: string
    userPhone?: string
    subject: string
    body: string
    type: string
    model?: string
    recordId?: string
    metadata?: Record<string, any>
    templateCode?: string
  }): Promise<void> {
    switch (opts.channel) {
      case 'in_app':
        await this.dispatchInApp(opts)
        break
      case 'email':
        await this.dispatchEmail(opts)
        break
      case 'sms':
        await this.dispatchSms(opts)
        break
      case 'push':
        await this.dispatchPush(opts)
        break
    }
  }

  private static async dispatchInApp(opts: {
    userId: string
    subject: string
    body: string
    type: string
    model?: string
    recordId?: string
    metadata?: Record<string, any>
  }): Promise<void> {
    // Use existing NotificationService
    try {
      const { NotificationService } = await import('@buildlish/module-notification')
      await NotificationService.create({
        user_id: opts.userId,
        title: opts.subject,
        body: opts.body.replace(/<[^>]*>/g, '').substring(0, 500), // Strip HTML for in-app
        type: (opts.type as any) || 'info',
        model: opts.model,
        record_id: opts.recordId,
        metadata: opts.metadata,
      })
    } catch (err: any) {
      // Fallback: write directly to notifications table
      const NotificationModel = ModelRegistry.getAllModels().get('notifications')
      if (NotificationModel) {
        await NotificationModel.create({
          user_id: opts.userId,
          title: opts.subject,
          body: opts.body.replace(/<[^>]*>/g, '').substring(0, 500),
          type: opts.type || 'info',
          model: opts.model,
          record_id: opts.recordId,
          is_read: false,
          metadata: opts.metadata,
        })
      } else {
        throw new Error('Notification model not available')
      }
    }
  }

  private static async dispatchEmail(opts: {
    userEmail?: string
    subject: string
    body: string
  }): Promise<void> {
    if (!opts.userEmail) {
      throw new Error('No email address for recipient')
    }

    await EmailSender.send({
      to: opts.userEmail,
      subject: opts.subject,
      html: opts.body,
    })
  }

  private static async dispatchSms(opts: {
    userPhone?: string
    body: string
  }): Promise<void> {
    if (!opts.userPhone) {
      throw new Error('No phone number for recipient')
    }

    const result = await SmsSender.send({
      to: opts.userPhone,
      body: opts.body.replace(/<[^>]*>/g, '').substring(0, 160), // Strip HTML, SMS limit
    })

    if (result.status === 'failed') {
      throw new Error('SMS provider not configured or send failed')
    }
  }

  private static async dispatchPush(opts: {
    userId: string
    subject: string
    body: string
    metadata?: Record<string, any>
  }): Promise<void> {
    const result = await PushSender.send({
      userId: opts.userId,
      title: opts.subject,
      body: opts.body.replace(/<[^>]*>/g, '').substring(0, 200),
      data: opts.metadata,
    })

    if (result.status === 'failed') {
      throw new Error('Push provider not configured or send failed')
    }
  }

  // ─── Helpers ───────────────────────────────────────────────

  /** Render {{variable}} placeholders in template strings */
  static render(template: string, context: Record<string, any>): string {
    return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
      const value = context[key]
      return value !== undefined && value !== null ? String(value) : ''
    })
  }

  /** Get template by code (cached) */
  private static async getTemplate(code: string): Promise<TemplateRecord | null> {
    if (this.templateCache.has(code)) return this.templateCache.get(code)!

    const TemplateModel = ModelRegistry.getAllModels().get('notify_templates')
    if (!TemplateModel) return null

    const results = await TemplateModel.findAll({
      where: { code, active: true },
      limit: 1,
    })

    const template = (results as any[])[0]
    if (template) {
      this.templateCache.set(code, template)
    }
    return template || null
  }

  /** Clear template cache (call after template updates) */
  static clearTemplateCache(): void {
    this.templateCache.clear()
  }

  /** Resolve user IDs to user records (email, phone, name) */
  private static async resolveUsers(userIds: string[]): Promise<Map<string, any>> {
    const result = new Map<string, any>()
    if (userIds.length === 0) return result

    try {
      const UserModel = ModelRegistry.getAllModels().get('users')
      if (!UserModel) return result

      for (const userId of userIds) {
        try {
          const user = await UserModel.findById(userId)
          if (user) result.set(userId, user)
        } catch {}
      }
    } catch {}

    return result
  }

  /** Load user preferences for a category (batch) */
  private static async getPreferences(
    userIds: string[],
    category: string
  ): Promise<Map<string, PreferenceRecord>> {
    const result = new Map<string, PreferenceRecord>()
    if (userIds.length === 0) return result

    const PrefModel = ModelRegistry.getAllModels().get('notify_preferences')
    if (!PrefModel) return result // No preferences model = all defaults (allow all)

    try {
      for (const userId of userIds) {
        const prefs = await PrefModel.findAll({
          where: { userid: userId, category },
          limit: 1,
        })
        if ((prefs as any[]).length > 0) {
          result.set(userId, (prefs as any[])[0])
        }
      }
    } catch {}

    return result
  }

  /** Log a delivery attempt */
  private static async logDelivery(entry: {
    templateCode?: string
    channel: NotifyChannel
    recipientId: string
    recipientAddress?: string
    subject: string
    body: string
    status: 'pending' | 'sent' | 'failed'
    error?: string
    model?: string
    recordId?: string
    metadata?: Record<string, any>
  }): Promise<void> {
    try {
      const LogModel = ModelRegistry.getAllModels().get('notify_logs')
      if (!LogModel) return

      await LogModel.create({
        templatecode: entry.templateCode || null,
        channel: entry.channel,
        recipientid: entry.recipientId,
        recipientaddress: entry.recipientAddress || null,
        subject: entry.subject,
        body: entry.body,
        status: entry.status,
        error: entry.error || null,
        model: entry.model || null,
        recordid: entry.recordId || null,
        metadata: entry.metadata || null,
        sentat: new Date().toISOString(),
      })
    } catch (err: any) {
      // Never let log failure break notification delivery
      logger.error(`NotifyService: Failed to log delivery: ${err.message}`)
    }
  }
}
