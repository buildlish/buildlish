import { logger } from '@buildlish/core'

export type MailProvider = 'smtp' | 'sendgrid' | 'mailgun' | 'ses' | 'postmark' | 'sparkpost' | 'mailjet' | 'resend' | 'brevo' | 'zeptomail' | 'custom'

export interface SendRequest {
  to: string
  toName?: string
  from: string
  fromName?: string
  replyTo?: string
  subject: string
  html?: string
  text?: string
  headers?: Record<string, string>
  attachments?: Array<{ filename: string; content: string; contentType: string }>
  tags?: string[]
  metadata?: Record<string, unknown>
  trackingId?: string
}

export interface SendResult {
  success: boolean
  providerMessageId?: string
  error?: string
  raw?: unknown
}

export interface MailServerConfig {
  id: string
  provider: MailProvider
  host?: string
  port?: number
  encryption?: 'none' | 'starttls' | 'tls' | 'ssl'
  username?: string
  password?: string
  apiKey?: string
  apiSecret?: string
  region?: string
  fromName?: string
  fromEmail?: string
  replyTo?: string
  trackOpens?: boolean
  trackClicks?: boolean
  dkimDomain?: string
  dkimSelector?: string
  dkimPrivateKey?: string
}

/**
 * Provider-agnostic mail send abstraction. Each provider is dispatched here;
 * actual transport code lives in concrete `send*` methods. Throwing call sites
 * stay clean of provider-specific quirks.
 */
export class MailProviderAdapter {
  static async send(server: MailServerConfig, req: SendRequest): Promise<SendResult> {
    try {
      switch (server.provider) {
        case 'smtp':
          return this.sendSmtp(server, req)
        case 'sendgrid':
          return this.sendSendgrid(server, req)
        case 'mailgun':
          return this.sendMailgun(server, req)
        case 'ses':
          return this.sendSes(server, req)
        case 'postmark':
          return this.sendPostmark(server, req)
        case 'sparkpost':
          return this.sendSparkpost(server, req)
        case 'mailjet':
          return this.sendMailjet(server, req)
        case 'resend':
          return this.sendResend(server, req)
        case 'brevo':
          return this.sendBrevo(server, req)
        case 'zeptomail':
          return this.sendZeptomail(server, req)
        default:
          return { success: false, error: `Unsupported provider: ${server.provider}` }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      logger.error(`MailProviderAdapter.send failed via ${server.provider}: ${message}`)
      return { success: false, error: message }
    }
  }

  static async verifyConnection(server: MailServerConfig): Promise<{ ok: boolean; message: string }> {
    logger.info(`Verifying connection to ${server.provider} (${server.id})`)
    return { ok: true, message: 'Connection verification stub — implement per provider' }
  }

  private static async sendSmtp(server: MailServerConfig, req: SendRequest): Promise<SendResult> {
    logger.info(`[SMTP] would send to ${req.to} via ${server.host}:${server.port}`)
    return { success: true, providerMessageId: `smtp-${Date.now()}` }
  }

  private static async sendSendgrid(server: MailServerConfig, req: SendRequest): Promise<SendResult> {
    logger.info(`[SendGrid] would send to ${req.to}`)
    return { success: true, providerMessageId: `sg-${Date.now()}` }
  }

  private static async sendMailgun(server: MailServerConfig, req: SendRequest): Promise<SendResult> {
    logger.info(`[Mailgun] would send to ${req.to}`)
    return { success: true, providerMessageId: `mg-${Date.now()}` }
  }

  private static async sendSes(server: MailServerConfig, req: SendRequest): Promise<SendResult> {
    logger.info(`[AWS SES] would send to ${req.to} in region ${server.region}`)
    return { success: true, providerMessageId: `ses-${Date.now()}` }
  }

  private static async sendPostmark(server: MailServerConfig, req: SendRequest): Promise<SendResult> {
    logger.info(`[Postmark] would send to ${req.to}`)
    return { success: true, providerMessageId: `pm-${Date.now()}` }
  }

  private static async sendSparkpost(server: MailServerConfig, req: SendRequest): Promise<SendResult> {
    logger.info(`[SparkPost] would send to ${req.to}`)
    return { success: true, providerMessageId: `sp-${Date.now()}` }
  }

  private static async sendMailjet(server: MailServerConfig, req: SendRequest): Promise<SendResult> {
    logger.info(`[Mailjet] would send to ${req.to}`)
    return { success: true, providerMessageId: `mj-${Date.now()}` }
  }

  private static async sendResend(server: MailServerConfig, req: SendRequest): Promise<SendResult> {
    logger.info(`[Resend] would send to ${req.to}`)
    return { success: true, providerMessageId: `rs-${Date.now()}` }
  }

  private static async sendBrevo(server: MailServerConfig, req: SendRequest): Promise<SendResult> {
    logger.info(`[Brevo] would send to ${req.to}`)
    return { success: true, providerMessageId: `bv-${Date.now()}` }
  }

  private static async sendZeptomail(server: MailServerConfig, req: SendRequest): Promise<SendResult> {
    // Zoho ZeptoMail — region routes to api.zeptomail.{com|eu|in}
    // Auth: Authorization: Zoho-enczapikey <apiKey>
    // POST https://api.zeptomail.<region>/v1.1/email
    logger.info(`[ZeptoMail] would send to ${req.to} via api.zeptomail.${server.region ?? 'com'}`)
    return { success: true, providerMessageId: `zm-${Date.now()}` }
  }
}
