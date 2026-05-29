import { logger } from '@buildlish/core'
import { randomBytes } from 'crypto'

export interface SubscribeRequest {
  email: string
  listIds: string[]
  contactData?: {
    firstName?: string
    lastName?: string
    phone?: string
    title?: string
    companyName?: string
    language?: string
    country?: string
    attributes?: Record<string, unknown>
  }
  source: 'manual' | 'import' | 'form' | 'api' | 'integration' | 'campaign'
  sourceRef?: string
  ipAddress?: string
  userAgent?: string
  formId?: string
  consentText?: string
}

export interface SubscribeResult {
  contactId: string
  listIds: string[]
  blacklisted: boolean
  requiresConfirmation: boolean
  confirmationToken?: string
}

/**
 * Manages list subscription lifecycle: upserts the contact, checks the
 * blacklist, creates list_contacts rows, handles single vs double opt-in,
 * writes the consent log, and returns confirmation token when needed.
 */
export class ListSubscriptionService {
  static async subscribe(req: SubscribeRequest): Promise<SubscribeResult> {
    const email = req.email.trim().toLowerCase()
    if (!email || !email.includes('@')) {
      throw new Error('Invalid email address')
    }

    const { MarketingContact } = await import('../models/MarketingContact.model.js')
    const { MarketingList } = await import('../models/MarketingList.model.js')
    const { MarketingListContact } = await import('../models/MarketingListContact.model.js')
    const { MarketingBlacklist } = await import('../models/MarketingBlacklist.model.js')
    const { MarketingConsentLog } = await import('../models/MarketingConsentLog.model.js')

    const blacklisted = await this.isBlacklisted(MarketingBlacklist, email)
    if (blacklisted) {
      logger.info(`Subscription blocked: ${email} is blacklisted`)
      return { contactId: '', listIds: [], blacklisted: true, requiresConfirmation: false }
    }

    const existing = await MarketingContact.findAll({ domain: [['email', '=', email]] })
    let contactId: string
    if (existing.length > 0) {
      contactId = existing[0].id
      const updates: Record<string, unknown> = {}
      if (req.contactData?.firstName && !existing[0].firstName) updates.firstName = req.contactData.firstName
      if (req.contactData?.lastName && !existing[0].lastName) updates.lastName = req.contactData.lastName
      if (req.contactData?.companyName && !existing[0].companyName) updates.companyName = req.contactData.companyName
      if (req.contactData?.phone && !existing[0].phone) updates.phone = req.contactData.phone
      if (req.contactData?.title && !existing[0].title) updates.title = req.contactData.title
      if (req.contactData?.country && !existing[0].country) updates.country = req.contactData.country
      if (req.contactData?.language && !existing[0].language) updates.language = req.contactData.language
      if (existing[0].status === 'unsubscribed') updates.status = 'active'
      if (Object.keys(updates).length > 0) await MarketingContact.update(contactId, updates)
    } else {
      const created = await MarketingContact.create({
        email,
        firstName: req.contactData?.firstName,
        lastName: req.contactData?.lastName,
        phone: req.contactData?.phone,
        title: req.contactData?.title,
        companyName: req.contactData?.companyName,
        language: req.contactData?.language ?? 'en',
        country: req.contactData?.country,
        attributes: req.contactData?.attributes,
        status: 'active',
        source: req.source,
        sourceRef: req.sourceRef,
        optInIp: req.ipAddress,
        optInAt: new Date().toISOString(),
      })
      contactId = created.id
    }

    let requiresConfirmation = false
    let confirmationToken: string | undefined
    const subscribedTo: string[] = []

    for (const listId of req.listIds) {
      const list = await MarketingList.findById(listId)
      if (!list || list.status !== 'active') continue

      const existingSub = await MarketingListContact.findAll({
        domain: [['listId', '=', listId], ['contactId', '=', contactId]],
      })

      const doubleOptIn = list.optinMode === 'double'
      const initialStatus = doubleOptIn ? 'pending' : 'confirmed'
      const token = doubleOptIn ? randomBytes(32).toString('hex') : undefined

      if (existingSub.length > 0) {
        const sub = existingSub[0]
        if (sub.status === 'unsubscribed' || sub.status === 'bounced') {
          await MarketingListContact.update(sub.id, {
            status: initialStatus,
            subscribedAt: new Date().toISOString(),
            unsubscribedAt: null,
            unsubscribeReason: null,
            confirmationToken: token,
            confirmationSentAt: doubleOptIn ? new Date().toISOString() : null,
            confirmedAt: doubleOptIn ? null : new Date().toISOString(),
            optInIp: req.ipAddress,
            source: req.source,
            sourceRef: req.sourceRef,
          })
        }
        if (doubleOptIn && sub.status === 'pending') {
          requiresConfirmation = true
          confirmationToken = sub.confirmationToken ?? token
        }
      } else {
        await MarketingListContact.create({
          listId,
          contactId,
          status: initialStatus,
          subscribedAt: new Date().toISOString(),
          confirmedAt: doubleOptIn ? null : new Date().toISOString(),
          confirmationToken: token,
          confirmationSentAt: doubleOptIn ? new Date().toISOString() : null,
          optInIp: req.ipAddress,
          source: req.source,
          sourceRef: req.sourceRef,
        })
        if (doubleOptIn) {
          requiresConfirmation = true
          confirmationToken = token
        }
      }
      subscribedTo.push(listId)
    }

    await MarketingConsentLog.create({
      contactId,
      email,
      formId: req.formId,
      action: requiresConfirmation ? 'opt_in' : 'opt_in_confirmed',
      source: req.source === 'form' ? 'form' : req.source === 'api' ? 'api' : req.source === 'import' ? 'import' : 'admin',
      sourceRef: req.sourceRef,
      consentText: req.consentText,
      ipAddress: req.ipAddress,
      userAgent: req.userAgent,
      proof: {
        listIds: subscribedTo,
        contactData: req.contactData,
      },
    })

    return {
      contactId,
      listIds: subscribedTo,
      blacklisted: false,
      requiresConfirmation,
      confirmationToken,
    }
  }

  static async confirmSubscription(token: string, ipAddress?: string): Promise<{ confirmed: boolean; listId?: string; contactId?: string }> {
    const { MarketingListContact } = await import('../models/MarketingListContact.model.js')
    const { MarketingConsentLog } = await import('../models/MarketingConsentLog.model.js')
    const { MarketingContact } = await import('../models/MarketingContact.model.js')

    const subs = await MarketingListContact.findAll({ domain: [['confirmationToken', '=', token]] })
    if (subs.length === 0) return { confirmed: false }
    const sub = subs[0]
    if (sub.status === 'confirmed') return { confirmed: true, listId: sub.listId, contactId: sub.contactId }

    await MarketingListContact.update(sub.id, {
      status: 'confirmed',
      confirmedAt: new Date().toISOString(),
      confirmationToken: null,
    })

    const contact = await MarketingContact.findById(sub.contactId)
    if (contact) {
      await MarketingConsentLog.create({
        contactId: contact.id,
        email: contact.email,
        listId: sub.listId,
        action: 'opt_in_confirmed',
        source: 'unsubscribe_link',
        ipAddress,
        proof: { token: token.slice(0, 8) + '...' },
      })
    }

    return { confirmed: true, listId: sub.listId, contactId: sub.contactId }
  }

  static async unsubscribe(email: string, listId?: string, reason?: string, ipAddress?: string): Promise<{ count: number }> {
    const { MarketingContact } = await import('../models/MarketingContact.model.js')
    const { MarketingListContact } = await import('../models/MarketingListContact.model.js')
    const { MarketingConsentLog } = await import('../models/MarketingConsentLog.model.js')

    const contacts = await MarketingContact.findAll({ domain: [['email', '=', email.toLowerCase()]] })
    if (contacts.length === 0) return { count: 0 }
    const contact = contacts[0]

    const filter: any[] = [['contactId', '=', contact.id], ['status', '!=', 'unsubscribed']]
    if (listId) filter.push(['listId', '=', listId])
    const subs = await MarketingListContact.findAll({ domain: filter })

    for (const sub of subs) {
      await MarketingListContact.update(sub.id, {
        status: 'unsubscribed',
        unsubscribedAt: new Date().toISOString(),
        unsubscribeReason: reason,
        optOutIp: ipAddress,
      })
    }

    if (!listId) {
      await MarketingContact.update(contact.id, {
        status: 'unsubscribed',
        optOutAt: new Date().toISOString(),
      })
    }

    await MarketingConsentLog.create({
      contactId: contact.id,
      email: contact.email,
      listId,
      action: 'opt_out',
      source: 'unsubscribe_link',
      ipAddress,
      proof: { reason },
    })

    return { count: subs.length }
  }

  private static async isBlacklisted(MarketingBlacklist: any, email: string): Promise<boolean> {
    const domain = email.split('@')[1]
    const entries = await MarketingBlacklist.findAll({
      domain: [
        '|',
        '&', ['type', '=', 'email'], ['value', '=', email],
        '&', ['type', '=', 'domain'], ['value', '=', domain],
        ['active', '=', true],
      ],
    })
    return entries.length > 0
  }
}
