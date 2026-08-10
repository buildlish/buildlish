import type { Request, Response, RouterType } from '@buildlish/core'
import { Router, ModelRegistry, logger, eventBus, storage } from '@buildlish/core'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const multer = require('multer')

/**
 * /api/documents/portal — public DocumentRequest recipient portal.
 *
 * Token-gated (no session). The token is the unguessable `publicToken`
 * minted by `documents.request()` and emailed to the recipient. Routes
 * never echo internal IDs to the public — every response is shaped for
 * the portal SPA only.
 *
 *   GET    /portal/:token                              request + items snapshot
 *   POST   /portal/:token/items/:itemId/upload         attach a file to one item
 *   POST   /portal/:token/items/:itemId/skip           recipient marks N/A (if optional)
 *   POST   /portal/:token/submit                       declare done; flips to awaiting_review
 *   POST   /portal/:token/otp/request                  email OTP (when requiresOtp=true)
 *   POST   /portal/:token/otp/verify                   exchange OTP for short-lived bearer
 *
 * Auth model: bearer-less. The token in the URL IS the auth. For
 * requests with `requiresOtp=true`, OTP unlocks the upload/submit
 * routes by setting a short-lived signed cookie/header — this scaffold
 * accepts a `x-portal-otp` echo header so the SPA can roundtrip
 * without cookies; tightening to HMAC ticket is a follow-up.
 */

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024, files: 5 },
})

const requireModel = (name: string): any => {
  const m = ModelRegistry.getAllModels().get(name)
  if (!m) throw new Error(`[documents.portal] model '${name}' not registered`)
  return m
}

const publicRequestShape = (req: any, items: any[]) => ({
  code: req.code,
  name: req.name,
  description: req.description,
  purpose: req.purpose,
  recipientName: req.recipientName,
  recipientLocale: req.recipientLocale,
  requestedForRecordName: req.requestedForRecordName,
  state: req.state,
  dueAt: req.dueAt,
  expiresAt: req.expiresAt,
  progressPct: req.progressPct,
  itemsTotal: req.itemsTotal,
  itemsSubmitted: req.itemsSubmitted,
  itemsAccepted: req.itemsAccepted,
  requiresOtp: !!req.requiresOtp,
  portalBrandingId: req.portalBrandingId,
  items: items.map((i) => ({
    id: i.id,
    sequence: i.sequence,
    typeCode: i.typeCode,
    label: i.label,
    instructions: i.instructions,
    sampleFileUrl: i.sampleFileUrl,
    isRequired: i.isRequired,
    multipleAllowed: i.multipleAllowed,
    minFiles: i.minFiles,
    maxFiles: i.maxFiles,
    requiredFieldKeys: i.requiredFieldKeys,
    state: i.state,
    validationState: i.validationState,
    validationIssues: i.validationIssues,
    rejectionReason: i.rejectionReason,
    reviewerComment: i.reviewerComment,
    documentsUploadedCount: i.documentsUploadedCount,
  })),
})

const loadRequestByToken = async (token: string) => {
  const R = requireModel('doc_requests')
  const rows: any[] = await R.findAll({ where: { publicToken: token }, limit: 1 })
  const r = rows[0]
  if (!r) return null
  if (!r.portalEnabled) return { req: r, blocked: 'portal_disabled' as const }
  if (r.state === 'cancelled' || r.state === 'archived') return { req: r, blocked: 'cancelled' as const }
  if (r.expiresAt && new Date(r.expiresAt).getTime() < Date.now()) return { req: r, blocked: 'expired' as const }
  return { req: r, blocked: null as null }
}

const recomputeProgress = async (request: any, requestModel: any, itemModel: any) => {
  const items: any[] = await itemModel.findAll({ where: { requestId: request.id }, limit: 500 })
  const required = items.filter((i: any) => i.isRequired !== false)
  const submitted = items.filter((i: any) => ['submitted', 'auto_validated', 'awaiting_review', 'accepted'].includes(i.state)).length
  const accepted = items.filter((i: any) => i.state === 'accepted').length
  const rejected = items.filter((i: any) => i.state === 'rejected').length
  const denom = Math.max(1, required.length)
  const pct = Math.min(100, Math.round((submitted / denom) * 10000) / 100)
  await requestModel.update(request.id, {
    itemsTotal: items.length,
    itemsRequired: required.length,
    itemsSubmitted: submitted,
    itemsAccepted: accepted,
    itemsRejected: rejected,
    progressPct: pct,
    lastActivityAt: new Date(),
  })
}

// In-memory OTP store. Production should swap for Redis/eventBus — this
// keeps the route file self-contained; OTPs are short-lived (5 min).
const otpStore = new Map<string, { code: string; expiresAt: number; attempts: number }>()

const generateOtp = () => String(Math.floor(100000 + Math.random() * 900000))

export function createPortalRouter(): RouterType {
  const router = Router()

  // ── Snapshot ───────────────────────────────────────────────────────
  router.get('/portal/:token', async (req: Request, res: Response) => {
    try {
      const loaded = await loadRequestByToken(req.params.token!)
      if (!loaded) return res.status(404).json({ ok: false, error: 'not_found' })
      if (loaded.blocked) return res.status(410).json({ ok: false, error: loaded.blocked })

      const I = requireModel('doc_request_items')
      const items: any[] = await I.findAll({ where: { requestId: loaded.req.id }, orderBy: ['sequence'], limit: 500 })

      // First-open stamp + state flip to 'opened'.
      const updates: any = {}
      if (!loaded.req.firstOpenedAt) updates.firstOpenedAt = new Date()
      if (loaded.req.state === 'sent') updates.state = 'opened'
      if (Object.keys(updates).length > 0) {
        const R = requireModel('doc_requests')
        await R.update(loaded.req.id, updates)
        eventBus.emit('documents:portal_opened', { requestId: loaded.req.id, token: req.params.token! })
      }

      res.json({ ok: true, data: publicRequestShape({ ...loaded.req, ...updates }, items) })
    } catch (err: any) {
      logger.error('[documents.portal] snapshot failed', { error: err?.message })
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── OTP issuance ───────────────────────────────────────────────────
  router.post('/portal/:token/otp/request', async (req: Request, res: Response) => {
    try {
      const loaded = await loadRequestByToken(req.params.token!)
      if (!loaded || loaded.blocked) return res.status(404).json({ ok: false })
      if (!loaded.req.requiresOtp) return res.json({ ok: true, otpRequired: false })

      const code = generateOtp()
      otpStore.set(req.params.token!, { code, expiresAt: Date.now() + 5 * 60_000, attempts: 0 })

      // Best-effort dispatch — discuss/email channel if available.
      eventBus.emit('documents:portal_otp_issued', {
        requestId: loaded.req.id,
        recipientEmail: loaded.req.recipientEmail,
        recipientPhone: loaded.req.recipientPhone,
        code,
      })
      res.json({ ok: true, otpRequired: true })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── OTP verification — echoed back via x-portal-otp on subsequent calls ──
  router.post('/portal/:token/otp/verify', async (req: Request, res: Response) => {
    const token = req.params.token!
    const body = (req.body ?? {}) as Record<string, any>
    const submitted = String(body.code || '').trim()
    const entry = otpStore.get(token)
    if (!entry || entry.expiresAt < Date.now()) {
      otpStore.delete(token)
      return res.status(400).json({ ok: false, error: 'otp_expired' })
    }
    entry.attempts += 1
    if (entry.attempts > 5) {
      otpStore.delete(token)
      return res.status(429).json({ ok: false, error: 'too_many_attempts' })
    }
    if (entry.code !== submitted) return res.status(401).json({ ok: false, error: 'otp_invalid' })
    // Mint a simple proof: SHA-derivable from token+code. Caller echoes
    // it back via x-portal-otp on writes; checkOtp() validates.
    res.json({ ok: true, proof: `${token}.${entry.code}` })
  })

  const checkOtp = (token: string, req: Request): boolean => {
    const entry = otpStore.get(token)
    if (!entry || entry.expiresAt < Date.now()) return false
    const header = String(req.headers['x-portal-otp'] || '')
    return header === `${token}.${entry.code}`
  }

  // ── Upload ─────────────────────────────────────────────────────────
  router.post(
    '/portal/:token/items/:itemId/upload',
    upload.single('file'),
    async (req: Request, res: Response) => {
      try {
        const loaded = await loadRequestByToken(req.params.token!)
        if (!loaded) return res.status(404).json({ ok: false, error: 'not_found' })
        if (loaded.blocked) return res.status(410).json({ ok: false, error: loaded.blocked })
        if (loaded.req.requiresOtp && !checkOtp(req.params.token!, req)) {
          return res.status(401).json({ ok: false, error: 'otp_required' })
        }

        const file = (req as any).file
        if (!file) return res.status(400).json({ ok: false, error: 'no_file' })

        const I = requireModel('doc_request_items')
        const items: any[] = await I.findAll({ where: { id: req.params.itemId!, requestId: loaded.req.id }, limit: 1 })
        const item = items[0]
        if (!item) return res.status(404).json({ ok: false, error: 'item_not_found' })
        if (['accepted', 'waived'].includes(item.state)) {
          return res.status(409).json({ ok: false, error: 'item_locked' })
        }
        if (item.maxFiles && (item.documentsUploadedCount ?? 0) >= item.maxFiles) {
          return res.status(409).json({ ok: false, error: 'max_files_exceeded' })
        }

        // Persist to storage
        const safeName = String(file.originalname || 'upload').replace(/[^a-zA-Z0-9._-]/g, '_')
        const storagePath = storage.generatePath(`documents/requests/${loaded.req.code}`, safeName)
        const uploaded = await storage.upload(file.buffer, storagePath, { mimetype: file.mimetype })

        // Create Document + Version
        const Doc = requireModel('doc_documents')
        const V = requireModel('doc_document_versions')
        const ext = (safeName.split('.').pop() || '').toLowerCase().slice(0, 20)
        const doc: any = await Doc.create({
          name: file.originalname || `Upload ${new Date().toISOString()}`,
          typeId: item.typeId,
          typeCode: item.typeCode,
          documentShape: 'file',
          folderId: loaded.req.targetFolderId,
          fileSize: uploaded.size,
          mimeType: file.mimetype,
          fileExtension: ext,
          processingState: 'pending',
          sourceChannel: 'request_portal',
          requestId: loaded.req.id,
          requestItemId: item.id,
        })
        const ver: any = await V.create({
          documentId: doc.id,
          versionNumber: 1,
          storageProvider: 's3',
          storagePath,
          storageBucket: undefined,
          fileName: safeName,
          fileSize: uploaded.size,
          mimeType: file.mimetype,
          fileExtension: ext,
          uploadChannel: 'request_portal',
          isCurrent: true,
          changeNote: 'Uploaded via request portal',
          uploadedFromIp: req.ip,
          uploadedFromUserAgent: String(req.headers['user-agent'] || '').slice(0, 500),
        })
        await Doc.update(doc.id, { currentVersionId: ver.id })

        // Auto-attach to the requested-for record if present
        if (loaded.req.requestedForModel && loaded.req.requestedForRecordId) {
          try {
            const { attach } = await import('../src/sdk.js')
            await attach({
              documentId: doc.id,
              relatedModel: loaded.req.requestedForModel,
              relatedRecordId: loaded.req.requestedForRecordId,
              relationKind: item.typeCode || 'request_upload',
              attachedViaModule: 'documents',
            })
          } catch (err: any) {
            logger.warn('[documents.portal] auto-attach failed', { error: err?.message })
          }
        }

        // Update item state + counters
        const docIds: string[] = Array.isArray(item.documentIds) ? [...item.documentIds, doc.id] : [doc.id]
        const newCount = (item.documentsUploadedCount ?? 0) + 1
        const meetsMin = newCount >= (item.minFiles ?? 1)
        await I.update(item.id, {
          documentsUploadedCount: newCount,
          documentIds: docIds,
          primaryDocumentId: item.primaryDocumentId || doc.id,
          state: meetsMin ? 'submitted' : 'partial',
          submittedAt: meetsMin ? new Date() : item.submittedAt,
        })

        // Recompute parent progress
        const R = requireModel('doc_requests')
        if (loaded.req.state === 'opened') await R.update(loaded.req.id, { state: 'in_progress' })
        await recomputeProgress(loaded.req, R, I)

        eventBus.emit('documents:portal_upload', { requestId: loaded.req.id, itemId: item.id, documentId: doc.id })
        res.json({ ok: true, data: { documentId: doc.id, versionId: ver.id, fileSize: uploaded.size } })
      } catch (err: any) {
        logger.error('[documents.portal] upload failed', { error: err?.message })
        res.status(500).json({ ok: false, error: err?.message })
      }
    },
  )

  // ── Recipient marks an optional item as N/A ────────────────────────
  router.post('/portal/:token/items/:itemId/skip', async (req: Request, res: Response) => {
    try {
      const loaded = await loadRequestByToken(req.params.token!)
      if (!loaded || loaded.blocked) return res.status(404).json({ ok: false })
      if (loaded.req.requiresOtp && !checkOtp(req.params.token!, req)) {
        return res.status(401).json({ ok: false, error: 'otp_required' })
      }

      const I = requireModel('doc_request_items')
      const item: any = (await I.findAll({ where: { id: req.params.itemId!, requestId: loaded.req.id }, limit: 1 }))[0]
      if (!item) return res.status(404).json({ ok: false, error: 'item_not_found' })
      if (item.isRequired) return res.status(409).json({ ok: false, error: 'item_required' })

      const reason = String((req.body as any)?.reason || '').slice(0, 300)
      await I.update(item.id, { state: 'skipped', notes: reason })
      const R = requireModel('doc_requests')
      await recomputeProgress(loaded.req, R, I)
      res.json({ ok: true })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── Submit ─────────────────────────────────────────────────────────
  router.post('/portal/:token/submit', async (req: Request, res: Response) => {
    try {
      const loaded = await loadRequestByToken(req.params.token!)
      if (!loaded || loaded.blocked) return res.status(404).json({ ok: false })
      if (loaded.req.requiresOtp && !checkOtp(req.params.token!, req)) {
        return res.status(401).json({ ok: false, error: 'otp_required' })
      }
      const I = requireModel('doc_request_items')
      const items: any[] = await I.findAll({ where: { requestId: loaded.req.id }, limit: 500 })
      const missing = items.filter((i: any) =>
        i.isRequired !== false && !['submitted', 'auto_validated', 'awaiting_review', 'accepted', 'waived'].includes(i.state),
      )
      if (missing.length > 0) {
        return res.status(409).json({
          ok: false,
          error: 'items_incomplete',
          missingItemIds: missing.map((m: any) => m.id),
        })
      }
      const R = requireModel('doc_requests')
      await R.update(loaded.req.id, {
        state: 'awaiting_review',
        submittedAt: new Date(),
        lastActivityAt: new Date(),
      })
      eventBus.emit('documents:request_submitted', { requestId: loaded.req.id, code: loaded.req.code })
      res.json({ ok: true })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  return router
}

export default createPortalRouter
