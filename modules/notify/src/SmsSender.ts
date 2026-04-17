import { logger } from '@buildlish/core'

export interface SmsOptions {
  to: string
  body: string
  from?: string
}

export interface SmsResult {
  messageId: string
  status: 'sent' | 'failed'
}

/**
 * Pluggable SMS sender.
 * Default: no-op (logs warning). Enable via SMS_PROVIDER env var.
 * Ready for Twilio, MessageBird, etc. integration.
 */
export class SmsSender {
  private static provider = process.env.SMS_PROVIDER || ''

  static async send(options: SmsOptions): Promise<SmsResult> {
    if (!this.provider) {
      logger.debug(`SmsSender: SMS_PROVIDER not configured — skipping SMS to ${options.to}`)
      return { messageId: '', status: 'failed' }
    }

    // Future: dispatch to provider-specific implementation
    switch (this.provider) {
      case 'twilio':
        return this.sendViaTwilio(options)
      default:
        logger.warn(`SmsSender: Unknown provider "${this.provider}"`)
        return { messageId: '', status: 'failed' }
    }
  }

  static isConfigured(): boolean {
    return !!this.provider
  }

  // Twilio stub — implement when needed
  private static async sendViaTwilio(_options: SmsOptions): Promise<SmsResult> {
    logger.warn('SmsSender: Twilio integration not yet implemented')
    return { messageId: '', status: 'failed' }
  }
}
