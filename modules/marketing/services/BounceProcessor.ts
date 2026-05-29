import { logger } from '@buildlish/core'

export type BounceType = 'hard' | 'soft' | 'block' | 'spam' | 'auto_reply' | 'unknown'
export type BounceCategory =
  | 'invalid_address'
  | 'mailbox_full'
  | 'message_too_large'
  | 'content_rejected'
  | 'policy_rejected'
  | 'reputation'
  | 'transient'
  | 'other'

export interface BounceEvent {
  email: string
  provider: string
  providerMessageId?: string
  campaignId?: string
  recipientId?: string
  smtpStatus?: string
  diagnosticCode?: string
  rawMessage?: string
  occurredAt?: Date
}

/**
 * Normalizes bounces from any provider into a uniform record, persists them,
 * applies side-effects (blacklist on hard bounces, retry schedule on soft),
 * and updates the contact's deliverability stats.
 */
export class BounceProcessor {
  static SOFT_BOUNCE_RETRY_LIMIT = 5
  static SOFT_BOUNCE_RETRY_HOURS = [1, 4, 12, 24, 48]

  static async process(event: BounceEvent): Promise<{ blacklisted: boolean; retryAt?: Date }> {
    const { bounceType, bounceCategory } = this.classify(event.smtpStatus, event.diagnosticCode)

    const { MarketingBounce } = await import('../models/MarketingBounce.model.js')
    const { MarketingContact } = await import('../models/MarketingContact.model.js')

    const occurredAt = (event.occurredAt ?? new Date()).toISOString()

    let contact: any = null
    try {
      const contacts = await MarketingContact.findAll({ domain: [['email', '=', event.email.toLowerCase()]] })
      contact = contacts[0] ?? null
    } catch (err) {
      logger.warn(`BounceProcessor: could not look up contact for ${event.email}`)
    }

    const previousSoftBounces = contact?.totalBounces ?? 0
    let retryAt: Date | undefined
    let blacklisted = false

    if (bounceType === 'soft') {
      const idx = Math.min(previousSoftBounces, this.SOFT_BOUNCE_RETRY_HOURS.length - 1)
      const hours = this.SOFT_BOUNCE_RETRY_HOURS[idx] ?? 24
      retryAt = new Date(Date.now() + hours * 3600 * 1000)
      if (previousSoftBounces + 1 >= this.SOFT_BOUNCE_RETRY_LIMIT) {
        blacklisted = await this.blacklistEmail(event.email, 'bounce_repeated', event.campaignId)
      }
    } else if (bounceType === 'hard' || bounceType === 'spam') {
      blacklisted = await this.blacklistEmail(
        event.email,
        bounceType === 'spam' ? 'complaint' : 'bounce_hard',
        event.campaignId,
      )
    }

    await MarketingBounce.create({
      email: event.email.toLowerCase(),
      bounceType,
      bounceCategory,
      smtpStatus: event.smtpStatus,
      diagnosticCode: event.diagnosticCode,
      rawMessage: event.rawMessage,
      provider: event.provider,
      providerMessageId: event.providerMessageId,
      campaignId: event.campaignId,
      recipientId: event.recipientId,
      contactId: contact?.id,
      occurredAt,
      retryAt: retryAt?.toISOString(),
      resolved: blacklisted,
    })

    if (contact) {
      await MarketingContact.update(contact.id, {
        totalBounces: previousSoftBounces + 1,
        status: blacklisted ? 'blacklisted' : bounceType === 'hard' ? 'bounced' : contact.status,
      })
    }

    return { blacklisted, retryAt }
  }

  static classify(smtpStatus?: string, diagnosticCode?: string): { bounceType: BounceType; bounceCategory: BounceCategory } {
    const status = (smtpStatus ?? '').trim()
    const code = (diagnosticCode ?? '').toLowerCase()

    if (/^5\.1\.[1-9]/.test(status) || code.includes('user unknown') || code.includes('no such user') || code.includes('does not exist')) {
      return { bounceType: 'hard', bounceCategory: 'invalid_address' }
    }
    if (/^5\.2\.2/.test(status) || code.includes('mailbox full') || code.includes('quota exceeded')) {
      return { bounceType: 'soft', bounceCategory: 'mailbox_full' }
    }
    if (/^5\.3\.4/.test(status) || code.includes('message too large') || code.includes('size limit')) {
      return { bounceType: 'hard', bounceCategory: 'message_too_large' }
    }
    if (/^5\.7\.1/.test(status) || code.includes('spam') || code.includes('blocked') || code.includes('blacklist')) {
      return { bounceType: 'spam', bounceCategory: 'reputation' }
    }
    if (code.includes('policy') || code.includes('rejected')) {
      return { bounceType: 'hard', bounceCategory: 'policy_rejected' }
    }
    if (/^4\./.test(status) || code.includes('temporarily') || code.includes('try again')) {
      return { bounceType: 'soft', bounceCategory: 'transient' }
    }
    if (/^5\./.test(status)) {
      return { bounceType: 'hard', bounceCategory: 'other' }
    }
    if (code.includes('out of office') || code.includes('auto-reply')) {
      return { bounceType: 'auto_reply', bounceCategory: 'other' }
    }
    return { bounceType: 'unknown', bounceCategory: 'other' }
  }

  private static async blacklistEmail(
    email: string,
    reason: 'bounce_hard' | 'bounce_repeated' | 'complaint',
    sourceCampaignId?: string,
  ): Promise<boolean> {
    try {
      const { MarketingBlacklist } = await import('../models/MarketingBlacklist.model.js')
      const existing = await MarketingBlacklist.findAll({
        domain: [['type', '=', 'email'], ['value', '=', email.toLowerCase()], ['active', '=', true]],
      })
      if (existing.length > 0) return true
      await MarketingBlacklist.create({
        type: 'email',
        value: email.toLowerCase(),
        reason,
        sourceCampaignId,
        active: true,
      })
      return true
    } catch (err) {
      logger.error(`Failed to blacklist ${email}: ${err instanceof Error ? err.message : String(err)}`)
      return false
    }
  }
}
