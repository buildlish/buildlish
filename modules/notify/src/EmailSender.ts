import nodemailer from 'nodemailer'
import type { Transporter } from 'nodemailer'
import { config, logger } from '@buildlish/core'

export interface EmailOptions {
  to: string | string[]
  subject: string
  html: string
  text?: string
  cc?: string | string[]
  bcc?: string | string[]
  from?: string
  replyTo?: string
}

export interface EmailResult {
  messageId: string
  accepted: string[]
  rejected: string[]
}

export class EmailSender {
  private static transporter: Transporter | null = null

  private static getTransporter(): Transporter {
    if (this.transporter) return this.transporter

    const host = config.get('SMTP_HOST') as string
    const port = config.get('SMTP_PORT') as number
    const user = config.get('SMTP_USER') as string
    const pass = config.get('SMTP_PASSWORD') as string

    if (!host) {
      throw new Error('SMTP_HOST not configured — cannot send email')
    }

    this.transporter = nodemailer.createTransport({
      host,
      port: port || 587,
      secure: port === 465,
      auth: user ? { user, pass } : undefined,
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
    })

    logger.info(`EmailSender: SMTP transporter created (${host}:${port || 587})`)
    return this.transporter
  }

  static async send(options: EmailOptions): Promise<EmailResult> {
    const transporter = this.getTransporter()
    const defaultFrom = config.get('SMTP_FROM') as string || 'noreply@buildlish.com'

    const info = await transporter.sendMail({
      from: options.from || defaultFrom,
      to: Array.isArray(options.to) ? options.to.join(', ') : options.to,
      cc: options.cc ? (Array.isArray(options.cc) ? options.cc.join(', ') : options.cc) : undefined,
      bcc: options.bcc ? (Array.isArray(options.bcc) ? options.bcc.join(', ') : options.bcc) : undefined,
      replyTo: options.replyTo,
      subject: options.subject,
      html: options.html,
      text: options.text,
    })

    return {
      messageId: info.messageId,
      accepted: info.accepted as string[],
      rejected: info.rejected as string[],
    }
  }

  static async verify(): Promise<boolean> {
    try {
      const transporter = this.getTransporter()
      await transporter.verify()
      return true
    } catch (err: any) {
      logger.warn(`EmailSender: SMTP verification failed: ${err.message}`)
      return false
    }
  }

  static close(): void {
    if (this.transporter) {
      (this.transporter as any).close?.()
      this.transporter = null
    }
  }
}
