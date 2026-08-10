import type { Request, Response, RouterType } from '@buildlish/core'
import { Router, ModelRegistry, logger, eventBus, storage } from '@buildlish/core'
import { AuthService } from '@buildlish/module-base'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const multer = require('multer')

/**
 * /api/documents — internal operator endpoints. These complement
 * the generic ApiRouter CRUD by exposing the document-specific
 * actions that CRUD can't model:
 *
 *   POST  /upload                              file → Document + Version (single shot)
 *   POST  /:id/extract                         (re)run the AI extraction worker
 *   POST  /:id/promote-attachment              wrap an existing attachments row
 *   POST  /:id/share                           thin wrapper around documents.share()
 *   POST  /requests/:id/send                   transition draft → sent
 *   POST  /proposals/:id/approve               apply a DocumentTargetProposal
 *   POST  /proposals/:id/reject                reject a DocumentTargetProposal
 *
 * Auth: a bearer token is required. We accept anything the platform's
 * AuthService recognizes; missing or invalid → 401.
 */

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024, files: 1 },
})

const requireModel = (name: string): any => {
  const m = ModelRegistry.getAllModels().get(name)
  if (!m) throw new Error(`[documents.api] model '${name}' not registered`)
  return m
}

const verifyUser = async (req: Request): Promise<any | null> => {
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  try {
    return await AuthService.verifyToken(token)
  } catch {
    return null
  }
}

const requireAuth = async (req: Request, res: Response): Promise<any | null> => {
  const user = await verifyUser(req)
  if (!user) {
    res.status(401).json({ ok: false, error: 'unauthorized' })
    return null
  }
  return user
}

export function createDocumentsRouter(): RouterType {
  const router = Router()

  // ── Upload (operator-side) ─────────────────────────────────────────
  router.post('/upload', upload.single('file'), async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const file = (req as any).file
      if (!file) return res.status(400).json({ ok: false, error: 'no_file' })

      const body = (req.body ?? {}) as Record<string, any>
      const typeCode = body.typeCode ? String(body.typeCode) : undefined
      const folderId = body.folderId ? String(body.folderId) : undefined

      const T = requireModel('doc_types')
      let typeId: string | undefined
      if (typeCode) {
        const t = (await T.findAll({ where: { code: typeCode }, limit: 1 }))[0] as any
        if (t) typeId = t.id
      }

      const safeName = String(file.originalname || 'upload').replace(/[^a-zA-Z0-9._-]/g, '_')
      const storagePath = storage.generatePath(`documents/uploads`, safeName)
      const uploaded = await storage.upload(file.buffer, storagePath, { mimetype: file.mimetype })
      const ext = (safeName.split('.').pop() || '').toLowerCase().slice(0, 20)

      const Doc = requireModel('doc_documents')
      const V = requireModel('doc_document_versions')
      const doc: any = await Doc.create({
        name: file.originalname || `Upload ${new Date().toISOString()}`,
        typeId,
        typeCode,
        documentShape: 'file',
        folderId,
        fileSize: uploaded.size,
        mimeType: file.mimetype,
        fileExtension: ext,
        processingState: typeCode ? 'pending' : 'ready',
        sourceChannel: 'upload',
        ownerUserId: user.id,
      })
      const ver: any = await V.create({
        documentId: doc.id,
        versionNumber: 1,
        storageProvider: 's3',
        storagePath,
        fileName: safeName,
        fileSize: uploaded.size,
        mimeType: file.mimetype,
        fileExtension: ext,
        uploadChannel: 'web_upload',
        uploadedByUserId: user.id,
        uploadedFromIp: req.ip,
        uploadedFromUserAgent: String(req.headers['user-agent'] || '').slice(0, 500),
        isCurrent: true,
      })
      await Doc.update(doc.id, { currentVersionId: ver.id })

      // Optional auto-attach (?relatedModel=...&relatedRecordId=...)
      if (body.relatedModel && body.relatedRecordId) {
        try {
          const { attach } = await import('../src/sdk.js')
          await attach({
            documentId: doc.id,
            relatedModel: String(body.relatedModel),
            relatedRecordId: String(body.relatedRecordId),
            relationKind: body.relationKind ? String(body.relationKind) : 'general',
            attachedByUserId: user.id,
            attachedViaModule: 'documents',
          })
        } catch (err: any) {
          logger.warn('[documents.api] auto-attach on upload failed', { error: err?.message })
        }
      }

      eventBus.emit('documents:uploaded', { documentId: doc.id, userId: user.id })
      res.json({ ok: true, data: { documentId: doc.id, versionId: ver.id } })
    } catch (err: any) {
      logger.error('[documents.api] upload failed', { error: err?.message })
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── Extract (re-run pipeline) ──────────────────────────────────────
  router.post('/:id/extract', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const { runExtractionForDocument } = await import('../src/extraction.js')
      const result = await runExtractionForDocument(req.params.id!)
      res.json({ ok: true, data: { provider: result.provider, fields: result.fields.length, tokensUsed: result.tokensUsed } })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── Promote a base attachment → managed Document ───────────────────
  router.post('/:id/promote-attachment', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const attId = req.params.id!
      const { promoteAttachment } = await import('../src/sdk.js')
      const out = await promoteAttachment(attId, {
        typeCode: body.typeCode,
        typeId: body.typeId,
        relatedModel: body.relatedModel,
        relatedRecordId: body.relatedRecordId,
        relationKind: body.relationKind,
        isPrimary: !!body.isPrimary,
        folderId: body.folderId,
        ownerUserId: user.id,
        enqueueExtraction: body.enqueueExtraction !== false,
      })
      res.json({ ok: true, data: out })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── Share (mint a DocumentAccessGrant) ─────────────────────────────
  router.post('/:id/share', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const body = (req.body ?? {}) as Record<string, any>
      const { share } = await import('../src/sdk.js')
      const grant = await share({
        documentId: req.params.id!,
        grantKind: body.grantKind || 'public_link',
        granteeUserId: body.granteeUserId,
        granteePartnerId: body.granteePartnerId,
        granteeEmail: body.granteeEmail,
        granteeRoleId: body.granteeRoleId,
        canView: body.canView,
        canDownload: body.canDownload,
        canComment: body.canComment,
        canReshare: body.canReshare,
        expiresInDays: body.expiresInDays,
        maxViews: body.maxViews,
        maxDownloads: body.maxDownloads,
        passwordHash: body.passwordHash,
        requiresOtpEmail: !!body.requiresOtpEmail,
        watermarkText: body.watermarkText,
        allowedDomains: body.allowedDomains,
        allowedIpCidrs: body.allowedIpCidrs,
        createdByUserId: user.id,
      })
      res.json({ ok: true, data: { id: grant.id, publicUrl: grant.publicUrl, publicToken: grant.publicToken } })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── DocumentRequest: send a draft ──────────────────────────────────
  router.post('/requests/:id/send', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const { sendRequest } = await import('../src/sdk.js')
      const row = await sendRequest(req.params.id!)
      res.json({ ok: true, data: { id: row.id, state: row.state, publicUrl: row.publicUrl } })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── Target-mapping proposal review ─────────────────────────────────
  router.post('/proposals/:id/approve', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const { applyTargetProposal } = await import('../src/sdk.js')
      const out = await applyTargetProposal(req.params.id!, user.id, String((req.body as any)?.notes || ''))
      res.json({ ok: true, data: out })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  router.post('/proposals/:id/reject', async (req: Request, res: Response) => {
    const user = await requireAuth(req, res); if (!user) return
    try {
      const { rejectTargetProposal } = await import('../src/sdk.js')
      const out = await rejectTargetProposal(req.params.id!, user.id, String((req.body as any)?.notes || ''))
      res.json({ ok: true, data: out })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  return router
}

export default createDocumentsRouter
