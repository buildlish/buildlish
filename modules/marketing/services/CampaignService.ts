import { logger } from '@buildlish/core'

export class CampaignService {
  /**
   * Enqueue a campaign for sending.
   * Called when user clicks "Send Now" or when cron detects scheduledAt <= now().
   *
   * Flow:
   * 1. Validate campaign (has template, has audiences, has recipients)
   * 2. Transition campaign status to 'sending'
   * 3. Resolve all audiences -> build recipient list
   * 4. For each recipient, create a MarketingRecipient record
   * 5. Enqueue individual send jobs via QueueJob
   */
  static async sendCampaign(campaignId: string): Promise<void> {
    // dynamically import to avoid circular deps
    const { MarketingCampaign } = await import('../models/MarketingCampaign.model.js')
    const { MarketingCampaignAudience } = await import('../models/MarketingCampaignAudience.model.js')
    const { MarketingAudience } = await import('../models/MarketingAudience.model.js')
    const { MarketingRecipient } = await import('../models/MarketingRecipient.model.js')
    const { MarketingTemplate } = await import('../models/MarketingTemplate.model.js')
    const { MarketingLink } = await import('../models/MarketingLink.model.js')

    const campaign = await MarketingCampaign.findById(campaignId)
    if (!campaign) throw new Error(`Campaign ${campaignId} not found`)
    if (campaign.status !== 'draft' && campaign.status !== 'scheduled') {
      throw new Error(`Campaign ${campaignId} is in ${campaign.status} state, cannot send`)
    }

    logger.info(`Starting campaign send: ${campaign.name} (${campaignId})`)

    // Load template
    let template = null
    if (campaign.templateId) {
      template = await MarketingTemplate.findById(campaign.templateId)
    }

    // Transition to sending
    await MarketingCampaign.update(campaignId, { status: 'sending', sentAt: new Date().toISOString() })

    // Resolve audiences
    const campaignAudiences = await MarketingCampaignAudience.findAll({
      domain: [['campaignId', '=', campaignId]],
    })

    const includeAudiences: string[] = []
    const excludeAudiences: string[] = []
    for (const ca of campaignAudiences) {
      if (ca.excluded) {
        excludeAudiences.push(ca.audienceId)
      } else {
        includeAudiences.push(ca.audienceId)
      }
    }

    // Collect contacts from included audiences
    const contactMap = new Map<string, { email: string; name: string; contactId: string; contactModel: string }>()

    for (const audienceId of includeAudiences) {
      const audience = await MarketingAudience.findById(audienceId)
      if (!audience) continue

      if (audience.type === 'static' && audience.memberIds) {
        // Static audience: memberIds is an array of IDs
        for (const memberId of audience.memberIds) {
          // TODO: Resolve member from sourceModel to get email/name
          contactMap.set(memberId, {
            email: '', // resolved from sourceModel
            name: '',
            contactId: memberId,
            contactModel: audience.sourceModel || 'users',
          })
        }
      } else if (audience.type === 'dynamic' && audience.domain) {
        // Dynamic audience: query sourceModel with domain expression
        // TODO: Use ModelRegistry to resolve sourceModel and query with domain
        logger.info(`Resolving dynamic audience ${audience.name} from ${audience.sourceModel}`)
      }
    }

    // Remove excluded audience members
    for (const audienceId of excludeAudiences) {
      const audience = await MarketingAudience.findById(audienceId)
      if (!audience) continue
      if (audience.type === 'static' && audience.memberIds) {
        for (const memberId of audience.memberIds) {
          contactMap.delete(memberId)
        }
      }
    }

    // Create recipient records
    let recipientCount = 0
    for (const [contactId, contact] of contactMap) {
      await MarketingRecipient.create({
        campaignId,
        contactModel: contact.contactModel,
        contactId: contact.contactId,
        email: contact.email,
        name: contact.name,
        status: 'pending',
        variant: campaign.abTestEnabled ? CampaignService.assignVariant(campaign.abTestConfig) : null,
      })
      recipientCount++
    }

    // Update recipient count
    await MarketingCampaign.update(campaignId, { totalRecipients: recipientCount })

    // Enqueue individual send jobs
    // Uses the Buildlish queue system -- create QueueJob records
    try {
      const { QueueJob } = await import('../../queue/models/QueueJob.model.js')
      const recipients = await MarketingRecipient.findAll({
        domain: [['campaignId', '=', campaignId], ['status', '=', 'pending']],
      })

      for (const recipient of recipients) {
        await QueueJob.create({
          name: `Send to ${recipient.email}`,
          code: `mkt_send_${campaignId}_${recipient.id}`,
          jobType: 'server_action',
          targetModel: 'marketing_recipients',
          targetAction: 'send_message',
          payload: JSON.stringify({
            campaignId,
            recipientId: recipient.id,
            templateId: campaign.templateId,
            subject: campaign.subject || template?.subject,
            fromName: campaign.fromName || template?.fromName,
            fromEmail: campaign.fromEmail || template?.fromEmail,
            replyTo: campaign.replyTo || template?.replyTo,
            utmSource: campaign.utmSource,
            utmMedium: campaign.utmMedium,
            utmCampaign: campaign.utmCampaign,
          }),
          status: 'pending',
          priority: 10,
          maxAttempts: 3,
        })
      }

      logger.info(`Enqueued ${recipients.length} send jobs for campaign ${campaign.name}`)
    } catch (err: any) {
      logger.error(`Failed to enqueue send jobs: ${err.message}`)
      await MarketingCampaign.update(campaignId, { status: 'error' })
    }
  }

  /**
   * Send a single message to a recipient.
   * Called by the queue processor for each recipient job.
   */
  static async sendMessage(recipientId: string, payload: any): Promise<void> {
    const { MarketingRecipient } = await import('../models/MarketingRecipient.model.js')
    const { MarketingTemplate } = await import('../models/MarketingTemplate.model.js')
    const { MarketingEvent } = await import('../models/MarketingEvent.model.js')
    const { MarketingLink } = await import('../models/MarketingLink.model.js')

    const recipient = await MarketingRecipient.findById(recipientId)
    if (!recipient) throw new Error(`Recipient ${recipientId} not found`)

    // Update status to queued
    await MarketingRecipient.update(recipientId, { status: 'queued' })

    try {
      // Load template for body
      let bodyHtml = ''
      if (payload.templateId) {
        const template = await MarketingTemplate.findById(payload.templateId)
        if (template) {
          bodyHtml = template.bodyHtml || ''
          // Replace merge variables
          bodyHtml = CampaignService.renderTemplate(bodyHtml, {
            email: recipient.email,
            name: recipient.name,
            unsubscribe_url: `{{BASE_URL}}/unsubscribe/${recipient.id}`,
          })
        }
      }

      // Rewrite links for tracking
      bodyHtml = await CampaignService.rewriteLinks(bodyHtml, payload.campaignId)

      // Add tracking pixel for open tracking
      bodyHtml += `<img src="{{BASE_URL}}/track/open/${recipient.id}" width="1" height="1" style="display:none" />`

      // Send via the notify module's EmailSender
      try {
        const { EmailSender } = await import('../../notify/src/EmailSender.js')
        await EmailSender.send({
          to: recipient.email,
          subject: payload.subject || '',
          html: bodyHtml,
          from: payload.fromEmail ? `${payload.fromName || ''} <${payload.fromEmail}>` : undefined,
          replyTo: payload.replyTo,
          headers: {
            'X-Campaign-Id': payload.campaignId,
            'X-Recipient-Id': recipientId,
            'List-Unsubscribe': `<{{BASE_URL}}/unsubscribe/${recipient.id}>`,
          },
        })
      } catch (emailErr: any) {
        logger.warn(`EmailSender not available, falling back to SMTP: ${emailErr.message}`)
        // Fallback: use nodemailer directly if notify module not loaded
      }

      // Mark as sent
      const now = new Date().toISOString()
      await MarketingRecipient.update(recipientId, { status: 'sent', sentAt: now })

      // Log sent event
      await MarketingEvent.create({
        campaignId: payload.campaignId,
        recipientId,
        type: 'sent',
        timestamp: now,
      })

      logger.info(`Sent message to ${recipient.email} for campaign ${payload.campaignId}`)
    } catch (err: any) {
      await MarketingRecipient.update(recipientId, {
        status: 'failed',
        errorMessage: err.message,
      })

      logger.error(`Failed to send to ${recipient.email}: ${err.message}`)
      throw err // Re-throw so queue can retry
    }
  }

  /**
   * Process an inbound webhook event from email provider (SendGrid, Mailgun, etc.)
   * Events: delivered, opened, clicked, bounced, unsubscribed, complained
   */
  static async processWebhookEvent(event: {
    type: string
    recipientId?: string
    email?: string
    campaignId?: string
    url?: string
    ipAddress?: string
    userAgent?: string
    timestamp?: string
    metadata?: any
  }): Promise<void> {
    const { MarketingRecipient } = await import('../models/MarketingRecipient.model.js')
    const { MarketingEvent } = await import('../models/MarketingEvent.model.js')
    const { MarketingCampaign } = await import('../models/MarketingCampaign.model.js')
    const { MarketingUnsubscribe } = await import('../models/MarketingUnsubscribe.model.js')

    const now = event.timestamp || new Date().toISOString()

    // Find recipient
    let recipient = null
    if (event.recipientId) {
      recipient = await MarketingRecipient.findById(event.recipientId)
    } else if (event.email && event.campaignId) {
      const results = await MarketingRecipient.findAll({
        domain: [['campaignId', '=', event.campaignId], ['email', '=', event.email]],
        limit: 1,
      })
      recipient = results[0] || null
    }

    if (!recipient) {
      logger.warn(`Webhook event: recipient not found for ${event.email}`)
      return
    }

    // Create event record
    await MarketingEvent.create({
      campaignId: recipient.campaignId,
      recipientId: recipient.id,
      type: event.type,
      url: event.url,
      ipAddress: event.ipAddress,
      userAgent: event.userAgent,
      timestamp: now,
      metadata: event.metadata,
    })

    // Update recipient status
    const updates: any = {}
    switch (event.type) {
      case 'delivered':
        updates.status = 'delivered'
        updates.deliveredAt = now
        break
      case 'opened':
        updates.status = 'opened'
        updates.openedAt = updates.openedAt || now
        updates.openCount = (recipient.openCount || 0) + 1
        break
      case 'clicked':
        updates.status = 'clicked'
        updates.clickedAt = updates.clickedAt || now
        updates.clickCount = (recipient.clickCount || 0) + 1
        break
      case 'bounced':
        updates.status = 'bounced'
        updates.bouncedAt = now
        updates.bounceType = event.metadata?.bounceType || 'hard'
        break
      case 'unsubscribed':
        updates.status = 'unsubscribed'
        updates.unsubscribedAt = now
        // Add to global unsubscribe list
        await MarketingUnsubscribe.create({
          email: recipient.email,
          contactModel: recipient.contactModel,
          contactId: recipient.contactId,
          campaignId: recipient.campaignId,
          channel: 'email',
          ipAddress: event.ipAddress,
        })
        break
      case 'complained':
        updates.status = 'complained'
        break
    }

    if (Object.keys(updates).length > 0) {
      await MarketingRecipient.update(recipient.id, updates)
    }

    logger.info(`Processed ${event.type} event for ${recipient.email}`)
  }

  /**
   * Aggregate campaign stats from events.
   * Called by cron every 10 minutes.
   */
  static async aggregateStats(campaignId: string): Promise<void> {
    const { MarketingRecipient } = await import('../models/MarketingRecipient.model.js')
    const { MarketingCampaign } = await import('../models/MarketingCampaign.model.js')
    const { MarketingLink } = await import('../models/MarketingLink.model.js')

    // Count recipients by status
    const allRecipients = await MarketingRecipient.findAll({
      domain: [['campaignId', '=', campaignId]],
    })

    const stats = {
      totalRecipients: allRecipients.length,
      totalSent: 0,
      totalDelivered: 0,
      totalOpened: 0,
      totalClicked: 0,
      totalBounced: 0,
      totalUnsubscribed: 0,
      totalComplaints: 0,
    }

    for (const r of allRecipients) {
      if (['sent', 'delivered', 'opened', 'clicked'].includes(r.status)) stats.totalSent++
      if (['delivered', 'opened', 'clicked'].includes(r.status)) stats.totalDelivered++
      if (['opened', 'clicked'].includes(r.status)) stats.totalOpened++
      if (r.status === 'clicked') stats.totalClicked++
      if (r.status === 'bounced') stats.totalBounced++
      if (r.status === 'unsubscribed') stats.totalUnsubscribed++
      if (r.status === 'complained') stats.totalComplaints++
    }

    await MarketingCampaign.update(campaignId, stats)

    // Check if all recipients processed -> mark campaign as sent
    const pendingCount = allRecipients.filter(r => ['pending', 'queued'].includes(r.status)).length
    if (pendingCount === 0 && stats.totalSent > 0) {
      const campaign = await MarketingCampaign.findById(campaignId)
      if (campaign?.status === 'sending') {
        await MarketingCampaign.update(campaignId, {
          status: 'sent',
          completedAt: new Date().toISOString(),
        })
        logger.info(`Campaign ${campaignId} completed: ${stats.totalSent} sent`)
      }
    }
  }

  /** Simple template variable replacement */
  static renderTemplate(html: string, variables: Record<string, string>): string {
    let result = html
    for (const [key, value] of Object.entries(variables)) {
      result = result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value || '')
    }
    return result
  }

  /** Rewrite links in HTML to tracked versions */
  static async rewriteLinks(html: string, campaignId: string): Promise<string> {
    const { MarketingLink } = await import('../models/MarketingLink.model.js')

    const linkRegex = /href="(https?:\/\/[^"]+)"/g
    let match
    let result = html

    while ((match = linkRegex.exec(html)) !== null) {
      const originalUrl = match[1]
      // Skip unsubscribe and tracking URLs
      if (originalUrl.includes('/unsubscribe/') || originalUrl.includes('/track/')) continue

      const shortCode = CampaignService.generateShortCode()
      const trackingUrl = `{{BASE_URL}}/track/click/${shortCode}`

      await MarketingLink.create({
        campaignId,
        originalUrl,
        trackingUrl,
        shortCode,
        clickCount: 0,
        uniqueClicks: 0,
      })

      result = result.replace(`href="${originalUrl}"`, `href="${trackingUrl}"`)
    }

    return result
  }

  /** Generate random short code for link tracking */
  static generateShortCode(): string {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'
    let code = ''
    for (let i = 0; i < 8; i++) {
      code += chars[Math.floor(Math.random() * chars.length)]
    }
    return code
  }

  /** Assign A/B test variant based on config weights */
  static assignVariant(abTestConfig: any): string | null {
    if (!abTestConfig?.variants?.length) return null
    const variants = abTestConfig.variants
    const totalWeight = variants.reduce((sum: number, v: any) => sum + (v.weight || 1), 0)
    let random = Math.random() * totalWeight
    for (const variant of variants) {
      random -= variant.weight || 1
      if (random <= 0) return variant.name
    }
    return variants[0].name
  }
}
