import { logger } from '@buildlish/core'

/**
 * Webhook handler for email service provider callbacks.
 * Supports SendGrid, Mailgun, Amazon SES, and generic providers.
 *
 * Mount as: POST /api/v1/marketing/webhooks/:provider
 */
export class WebhookHandler {

  /**
   * Route webhook to correct parser based on provider
   */
  static async handleWebhook(provider: string, body: any, headers: Record<string, string>): Promise<void> {
    const { CampaignService } = await import('./CampaignService.js')

    let events: Array<{
      type: string
      recipientId?: string
      email?: string
      campaignId?: string
      url?: string
      ipAddress?: string
      userAgent?: string
      timestamp?: string
      metadata?: any
    }> = []

    switch (provider) {
      case 'sendgrid':
        events = WebhookHandler.parseSendGrid(body)
        break
      case 'mailgun':
        events = WebhookHandler.parseMailgun(body)
        break
      case 'ses':
        events = WebhookHandler.parseSES(body)
        break
      case 'resend':
        events = WebhookHandler.parseResend(body)
        break
      default:
        // Generic: expect array of { type, email, campaignId, ... }
        events = Array.isArray(body) ? body : [body]
    }

    logger.info(`Processing ${events.length} webhook events from ${provider}`)

    for (const event of events) {
      try {
        await CampaignService.processWebhookEvent(event)
      } catch (err: any) {
        logger.error(`Failed to process webhook event: ${err.message}`)
      }
    }
  }

  /** Parse SendGrid Event Webhook format */
  static parseSendGrid(body: any[]): any[] {
    if (!Array.isArray(body)) return []
    return body.map(evt => {
      const typeMap: Record<string, string> = {
        delivered: 'delivered',
        open: 'opened',
        click: 'clicked',
        bounce: 'bounced',
        spamreport: 'complained',
        unsubscribe: 'unsubscribed',
        dropped: 'bounced',
      }
      return {
        type: typeMap[evt.event] || evt.event,
        email: evt.email,
        campaignId: evt.marketing_campaign_id || evt['X-Campaign-Id'],
        recipientId: evt['X-Recipient-Id'],
        url: evt.url,
        ipAddress: evt.ip,
        userAgent: evt.useragent,
        timestamp: evt.timestamp ? new Date(evt.timestamp * 1000).toISOString() : undefined,
        metadata: { provider: 'sendgrid', sgMessageId: evt.sg_message_id, reason: evt.reason },
      }
    })
  }

  /** Parse Mailgun webhook format */
  static parseMailgun(body: any): any[] {
    const eventData = body['event-data'] || body
    const typeMap: Record<string, string> = {
      delivered: 'delivered',
      opened: 'opened',
      clicked: 'clicked',
      failed: 'bounced',
      complained: 'complained',
      unsubscribed: 'unsubscribed',
    }
    return [{
      type: typeMap[eventData.event] || eventData.event,
      email: eventData.recipient,
      campaignId: eventData['user-variables']?.campaignId,
      recipientId: eventData['user-variables']?.recipientId,
      url: eventData.url,
      ipAddress: eventData.ip,
      userAgent: eventData['client-info']?.['user-agent'],
      timestamp: eventData.timestamp ? new Date(eventData.timestamp * 1000).toISOString() : undefined,
      metadata: { provider: 'mailgun', messageId: eventData.message?.headers?.['message-id'] },
    }]
  }

  /** Parse Amazon SES notification format */
  static parseSES(body: any): any[] {
    const message = typeof body.Message === 'string' ? JSON.parse(body.Message) : body
    const notificationType = message.notificationType || message.eventType

    const typeMap: Record<string, string> = {
      Delivery: 'delivered',
      Bounce: 'bounced',
      Complaint: 'complained',
      Open: 'opened',
      Click: 'clicked',
    }

    const mail = message.mail || {}
    const recipients = mail.destination || []

    return recipients.map((email: string) => ({
      type: typeMap[notificationType] || notificationType?.toLowerCase(),
      email,
      campaignId: mail.headers?.find((h: any) => h.name === 'X-Campaign-Id')?.value,
      recipientId: mail.headers?.find((h: any) => h.name === 'X-Recipient-Id')?.value,
      timestamp: mail.timestamp,
      metadata: { provider: 'ses', messageId: mail.messageId },
    }))
  }

  /** Parse Resend webhook format */
  static parseResend(body: any): any[] {
    const typeMap: Record<string, string> = {
      'email.delivered': 'delivered',
      'email.opened': 'opened',
      'email.clicked': 'clicked',
      'email.bounced': 'bounced',
      'email.complained': 'complained',
    }
    const data = body.data || {}
    return [{
      type: typeMap[body.type] || body.type,
      email: data.to?.[0],
      recipientId: data.headers?.['X-Recipient-Id'],
      campaignId: data.headers?.['X-Campaign-Id'],
      url: data.click?.url,
      timestamp: data.created_at,
      metadata: { provider: 'resend', emailId: data.email_id },
    }]
  }
}
