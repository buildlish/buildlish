/**
 * Scheduled-job entry points for the documents module.
 *
 * Each function is a pure batch routine that can be invoked from the
 * cron module via:
 *
 *   POST /api/v1/<table>/action/<method>  body: { ids:[], params:{} }
 *
 * `registerDocumentJobs()` attaches these to the appropriate model
 * classes so the dispatcher resolves them via path-3 (direct static
 * method lookup) in `packages/core/src/api/handlers/action.ts:153`.
 * No model file changes required — keeps schema files declarative.
 *
 * Seeded `cron_jobs` rows in `data/cron_jobs.ts` point at these
 * actions so a fresh tenant gets expiry warnings, retention purge,
 * and request-reminder cadence without operator setup.
 */
import { ModelRegistry, logger, eventBus } from '@buildlish/core'

const getModel = (name: string): any => ModelRegistry.getAllModels().get(name)

/**
 * Warn on documents approaching expiry. Emits one event per document,
 * stamps `expiryWarningSentAt`, and flips `isExpired` when past.
 *
 *   params: { warnDaysAhead?: number, batchSize?: number }
 */
export async function sweepExpiringDocuments(_ids?: string[], params?: any): Promise<{ warned: number; expired: number }> {
  const D = getModel('doc_documents')
  if (!D) return { warned: 0, expired: 0 }
  const warnDays = Number(params?.warnDaysAhead ?? 30)
  const batchSize = Number(params?.batchSize ?? 200)
  const now = Date.now()
  const cutoff = new Date(now + warnDays * 86400000)

  // Warning sweep
  const candidates: any[] = await D.findAll({
    where: { isExpired: false },
    limit: batchSize,
  }).catch(() => [])

  let warned = 0
  let expired = 0
  for (const d of candidates) {
    if (!d.expiresAt) continue
    const exp = new Date(d.expiresAt).getTime()
    if (exp < now) {
      await D.update(d.id, { isExpired: true })
      eventBus.emit('documents:expired', { documentId: d.id, typeCode: d.typeCode, expiresAt: d.expiresAt })
      expired += 1
      continue
    }
    if (exp <= cutoff.getTime() && !d.expiryWarningSentAt) {
      await D.update(d.id, { expiryWarningSentAt: new Date() })
      eventBus.emit('documents:expiry_warning', {
        documentId: d.id,
        typeCode: d.typeCode,
        expiresAt: d.expiresAt,
        daysUntilExpiry: Math.ceil((exp - now) / 86400000),
      })
      warned += 1
    }
  }
  logger.info(`[documents.jobs] expiry sweep: warned=${warned} expired=${expired}`)
  return { warned, expired }
}

/**
 * Purge document versions whose `expiresAt` retention boundary has
 * passed AND whose parent document is not on legal hold. The actual
 * blob deletion is best-effort; the row gets dropped regardless so the
 * catalog stays clean. Legal-hold documents are skipped entirely.
 *
 *   params: { batchSize?: number, dryRun?: boolean }
 */
export async function purgeRetainedVersions(_ids?: string[], params?: any): Promise<{ examined: number; purged: number; skipped: number }> {
  const V = getModel('doc_document_versions')
  const D = getModel('doc_documents')
  if (!V || !D) return { examined: 0, purged: 0, skipped: 0 }
  const batchSize = Number(params?.batchSize ?? 100)
  const dryRun = !!params?.dryRun

  const now = new Date()
  const versions: any[] = await V.findAll({ limit: batchSize }).catch(() => [])
  let examined = 0, purged = 0, skipped = 0
  for (const v of versions) {
    if (!v.expiresAt || new Date(v.expiresAt).getTime() > now.getTime()) continue
    examined += 1
    const doc: any = (await D.findAll({ where: { id: v.documentId }, limit: 1 }))[0]
    if (doc?.isLegalHold) { skipped += 1; continue }
    if (dryRun) { purged += 1; continue }

    try {
      // Best-effort blob removal — never block the row deletion.
      const { storage } = await import('@buildlish/core')
      try { await storage.delete(v.storagePath) } catch {}
      await V.delete(v.id)
      purged += 1
      eventBus.emit('documents:version_purged', { versionId: v.id, documentId: v.documentId })
    } catch (err: any) {
      logger.warn(`[documents.jobs] purge failed for version ${v.id}`, { error: err?.message })
      skipped += 1
    }
  }
  logger.info(`[documents.jobs] retention purge: examined=${examined} purged=${purged} skipped=${skipped} dryRun=${dryRun}`)
  return { examined, purged, skipped }
}

/**
 * Send reminders for in-flight DocumentRequests according to each
 * request's `reminderPolicy.schedule`. Idempotent: respects
 * `nextReminderAt` and `maxReminders`.
 *
 *   params: { batchSize?: number }
 */
export async function sendRequestReminders(_ids?: string[], params?: any): Promise<{ sent: number; skipped: number }> {
  const R = getModel('doc_requests')
  if (!R) return { sent: 0, skipped: 0 }
  const batchSize = Number(params?.batchSize ?? 200)

  const candidates: any[] = await R.findAll({
    where: {},
    limit: batchSize,
  }).catch(() => [])
  const active = candidates.filter((r: any) => ['sent', 'opened', 'in_progress', 'changes_requested'].includes(r.state))

  const now = new Date()
  let sent = 0, skipped = 0
  for (const r of active) {
    const policy = r.reminderPolicy || {}
    const maxReminders = Number(policy.maxReminders ?? 3)
    if ((r.remindersSent ?? 0) >= maxReminders) { skipped += 1; continue }
    if (r.nextReminderAt && new Date(r.nextReminderAt).getTime() > now.getTime()) { skipped += 1; continue }

    // Compute next reminder offset from schedule (days since last activity).
    const schedule: number[] = Array.isArray(policy.schedule) ? policy.schedule : [3, 7, 14]
    const offsetDays = schedule[(r.remindersSent ?? 0) % schedule.length] ?? 7
    const nextAt = new Date(now.getTime() + offsetDays * 86400000)

    await R.update(r.id, {
      remindersSent: (r.remindersSent ?? 0) + 1,
      lastReminderAt: now,
      nextReminderAt: nextAt,
    })
    eventBus.emit('documents:request_reminder', {
      requestId: r.id,
      code: r.code,
      recipientEmail: r.recipientEmail,
      remindersSent: (r.remindersSent ?? 0) + 1,
      via: { email: r.notifyByEmail, sms: r.notifyBySms, whatsapp: r.notifyByWhatsapp },
    })
    sent += 1
  }
  logger.info(`[documents.jobs] reminder sweep: sent=${sent} skipped=${skipped}`)
  return { sent, skipped }
}

/**
 * Mark unopened expired requests as 'expired'. Runs hourly.
 */
export async function expireStaleRequests(_ids?: string[], params?: any): Promise<{ expired: number }> {
  const R = getModel('doc_requests')
  if (!R) return { expired: 0 }
  const batchSize = Number(params?.batchSize ?? 200)
  const now = new Date()
  const rows: any[] = await R.findAll({ limit: batchSize }).catch(() => [])
  let expired = 0
  for (const r of rows) {
    if (!r.expiresAt) continue
    if (new Date(r.expiresAt).getTime() > now.getTime()) continue
    if (['expired', 'approved', 'rejected', 'cancelled', 'archived'].includes(r.state)) continue
    await R.update(r.id, { state: 'expired' })
    eventBus.emit('documents:request_expired', { requestId: r.id, code: r.code })
    expired += 1
  }
  return { expired }
}

/**
 * Attach all job methods to their target model classes so the
 * generic action dispatcher can find them. Idempotent.
 */
export function registerDocumentJobs(): void {
  const D = getModel('doc_documents')
  const V = getModel('doc_document_versions')
  const R = getModel('doc_requests')
  if (D) {
    ;(D as any).sweepExpiringDocuments = sweepExpiringDocuments
  }
  if (V) {
    ;(V as any).purgeRetainedVersions = purgeRetainedVersions
  }
  if (R) {
    ;(R as any).sendRequestReminders = sendRequestReminders
    ;(R as any).expireStaleRequests = expireStaleRequests
  }
  logger.info('[documents.jobs] registered: sweepExpiringDocuments, purgeRetainedVersions, sendRequestReminders, expireStaleRequests')
}
