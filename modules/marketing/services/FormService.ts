import { logger } from '@buildlish/core'
import { randomBytes } from 'crypto'
import { ListSubscriptionService } from './ListSubscriptionService.js'

export interface FormSubmitRequest {
  formId?: string
  publicSlug?: string
  data: Record<string, unknown>
  ipAddress?: string
  userAgent?: string
  referrer?: string
  country?: string
  city?: string
  utm?: {
    source?: string
    medium?: string
    campaign?: string
  }
  honeypot?: string
  captchaToken?: string
}

export interface FormSubmitResult {
  success: boolean
  status: 'pending' | 'confirmed' | 'subscribed' | 'rejected' | 'spam'
  message?: string
  redirectUrl?: string
  submissionId?: string
  confirmationToken?: string
}

/**
 * Handles signup form submissions: spam checks, captcha verification,
 * rate limiting, persistence to form_submissions, and delegating to
 * ListSubscriptionService for the actual subscribe operation.
 */
export class FormService {
  static async submit(req: FormSubmitRequest): Promise<FormSubmitResult> {
    const { MarketingForm } = await import('../models/MarketingForm.model.js')
    const { MarketingFormSubmission } = await import('../models/MarketingFormSubmission.model.js')

    const form = req.formId
      ? await MarketingForm.findById(req.formId)
      : req.publicSlug
        ? (await MarketingForm.findAll({ domain: [['publicSlug', '=', req.publicSlug]] }))[0]
        : null
    if (!form) return { success: false, status: 'rejected', message: 'Form not found' }
    if (form.status !== 'active') return { success: false, status: 'rejected', message: 'Form is not active' }

    if (form.honeypotField && req.data[form.honeypotField]) {
      logger.warn(`FormService: honeypot tripped on form ${form.code}`)
      await this.recordSubmission(MarketingFormSubmission, form, req, 'spam', 'Honeypot field filled')
      return { success: false, status: 'spam', message: 'Submission rejected' }
    }

    if (form.requireCaptcha && !req.captchaToken) {
      return { success: false, status: 'rejected', message: 'Captcha is required' }
    }
    if (form.requireCaptcha && req.captchaToken) {
      const captchaOk = await this.verifyCaptcha(form.captchaProvider, req.captchaToken)
      if (!captchaOk) {
        await this.recordSubmission(MarketingFormSubmission, form, req, 'spam', 'Captcha failed')
        return { success: false, status: 'spam', message: 'Captcha verification failed' }
      }
    }

    if (form.rateLimit && form.rateLimitWindow && req.ipAddress) {
      const since = new Date(Date.now() - form.rateLimitWindow * 1000).toISOString()
      const recent = await MarketingFormSubmission.findAll({
        domain: [['ipAddress', '=', req.ipAddress], ['formId', '=', form.id], ['createdAt', '>=', since]],
      })
      if (recent.length >= form.rateLimit) {
        await this.recordSubmission(MarketingFormSubmission, form, req, 'rejected', 'Rate limit exceeded')
        return { success: false, status: 'rejected', message: 'Too many submissions, try again later' }
      }
    }

    const email = String(req.data.email ?? '').trim().toLowerCase()
    if (!email || !email.includes('@')) {
      return { success: false, status: 'rejected', message: 'Valid email is required' }
    }

    const sub = await ListSubscriptionService.subscribe({
      email,
      listIds: (form.listIds as string[]) ?? [],
      contactData: {
        firstName: req.data.firstName as string | undefined,
        lastName: req.data.lastName as string | undefined,
        phone: req.data.phone as string | undefined,
        title: req.data.title as string | undefined,
        companyName: req.data.companyName as string | undefined,
        country: req.country,
        attributes: req.data,
      },
      source: 'form',
      sourceRef: form.code,
      ipAddress: req.ipAddress,
      userAgent: req.userAgent,
      formId: form.id,
      consentText: form.consentText,
    })

    const status: 'pending' | 'subscribed' = sub.requiresConfirmation ? 'pending' : 'subscribed'
    const submission = await this.recordSubmission(MarketingFormSubmission, form, req, status, undefined, sub.contactId, sub.confirmationToken)

    await MarketingForm.update(form.id, {
      submissionCount: (form.submissionCount ?? 0) + 1,
      conversionRate: form.viewCount > 0 ? (((form.submissionCount ?? 0) + 1) / form.viewCount) * 100 : 0,
    })

    return {
      success: true,
      status,
      submissionId: submission?.id,
      confirmationToken: sub.confirmationToken,
      message: status === 'pending'
        ? 'Please check your email to confirm your subscription'
        : (form.successMessage as string | undefined) ?? 'Thanks for subscribing!',
      redirectUrl: form.redirectUrl as string | undefined,
    }
  }

  static async trackView(publicSlug: string): Promise<void> {
    const { MarketingForm } = await import('../models/MarketingForm.model.js')
    const forms = await MarketingForm.findAll({ domain: [['publicSlug', '=', publicSlug]] })
    if (forms.length === 0) return
    const form = forms[0]
    await MarketingForm.update(form.id, {
      viewCount: (form.viewCount ?? 0) + 1,
      conversionRate: form.viewCount + 1 > 0 ? ((form.submissionCount ?? 0) / (form.viewCount + 1)) * 100 : 0,
    })
  }

  private static async recordSubmission(
    Submission: any,
    form: any,
    req: FormSubmitRequest,
    status: 'pending' | 'confirmed' | 'subscribed' | 'rejected' | 'spam',
    rejectionReason?: string,
    contactId?: string,
    confirmationToken?: string,
  ): Promise<{ id: string } | null> {
    try {
      return await Submission.create({
        formId: form.id,
        contactId,
        email: String(req.data.email ?? '').trim().toLowerCase(),
        data: req.data,
        status,
        rejectionReason,
        ipAddress: req.ipAddress,
        userAgent: req.userAgent,
        referrer: req.referrer,
        country: req.country,
        city: req.city,
        confirmationToken: confirmationToken ?? (status === 'pending' ? randomBytes(32).toString('hex') : undefined),
        confirmedAt: status === 'subscribed' || status === 'confirmed' ? new Date().toISOString() : null,
        utmSource: req.utm?.source,
        utmMedium: req.utm?.medium,
        utmCampaign: req.utm?.campaign,
      })
    } catch (err) {
      logger.error(`FormService.recordSubmission failed: ${err instanceof Error ? err.message : String(err)}`)
      return null
    }
  }

  private static async verifyCaptcha(provider: string, token: string): Promise<boolean> {
    logger.info(`FormService.verifyCaptcha: ${provider} stub — implement provider verification`)
    return token.length > 10
  }
}
