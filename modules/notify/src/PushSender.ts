import { logger } from '@buildlish/core'

export interface PushOptions {
  userId: string
  title: string
  body: string
  data?: Record<string, any>
  deviceTokens?: string[]
}

export interface PushResult {
  messageId: string
  status: 'sent' | 'failed'
}

/**
 * Pluggable push notification sender.
 * Default: no-op (logs warning). Enable via PUSH_PROVIDER env var.
 * Ready for Firebase Cloud Messaging (FCM), APNs, etc.
 */
export class PushSender {
  private static provider = process.env.PUSH_PROVIDER || ''

  static async send(options: PushOptions): Promise<PushResult> {
    if (!this.provider) {
      logger.debug(`PushSender: PUSH_PROVIDER not configured — skipping push to user ${options.userId}`)
      return { messageId: '', status: 'failed' }
    }

    switch (this.provider) {
      case 'fcm':
        return this.sendViaFcm(options)
      default:
        logger.warn(`PushSender: Unknown provider "${this.provider}"`)
        return { messageId: '', status: 'failed' }
    }
  }

  static isConfigured(): boolean {
    return !!this.provider
  }

  // Firebase stub — implement when needed
  private static async sendViaFcm(_options: PushOptions): Promise<PushResult> {
    logger.warn('PushSender: Firebase integration not yet implemented')
    return { messageId: '', status: 'failed' }
  }
}
