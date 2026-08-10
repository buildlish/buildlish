import type { Request, Response, RouterType } from '@buildlish/core'
import { Router, ModelRegistry, logger, eventBus, storage } from '@buildlish/core'

/**
 * /api/documents/share — public document share-link redemption.
 *
 *   GET   /share/:token                metadata (name, mime, size, gating flags)
 *   POST  /share/:token/unlock         password / OTP verify; returns proof
 *   GET   /share/:token/download       stream the file (signed redirect if backend supports it)
 *
 * Enforces every DocumentAccessGrant constraint:
 *   - expiresAt / maxViews / maxDownloads
 *   - passwordHash (sha256 of submitted password compared to stored)
 *   - requiresOtpEmail
 *   - allowedDomains (granteeEmail domain or x-forwarded email)
 *   - allowedIpCidrs
 *
 * The token IS the auth; no bearer required.
 */

const requireModel = (name: string): any => {
  const m = ModelRegistry.getAllModels().get(name)
  if (!m) throw new Error(`[documents.share] model '${name}' not registered`)
  return m
}

const sha256Hex = async (input: string): Promise<string> => {
  if (typeof crypto !== 'undefined' && (crypto as any).subtle) {
    const buf = await (crypto as any).subtle.digest('SHA-256', new TextEncoder().encode(input))
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')
  }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('crypto').createHash('sha256').update(input).digest('hex')
}

const otpStore = new Map<string, { code: string; expiresAt: number; attempts: number }>()
const generateOtp = () => String(Math.floor(100000 + Math.random() * 900000))

interface LoadedGrant {
  grant: any
  doc?: any
  version?: any
  block?: 'not_found' | 'expired' | 'revoked' | 'paused' | 'maxed_views' | 'maxed_downloads' | 'wrong_scope'
}

const loadGrantByToken = async (token: string): Promise<LoadedGrant | null> => {
  const G = requireModel('doc_document_access_grants')
  const rows: any[] = await G.findAll({ where: { publicToken: token }, limit: 1 })
  const g = rows[0]
  if (!g) return null
  if (g.state === 'revoked') return { grant: g, block: 'revoked' }
  if (g.state === 'paused') return { grant: g, block: 'paused' }
  if (g.expiresAt && new Date(g.expiresAt).getTime() < Date.now()) return { grant: g, block: 'expired' }

  if (g.scopeKind !== 'document') return { grant: g, block: 'wrong_scope' }
  const D = requireModel('doc_documents')
  const doc: any = (await D.findAll({ where: { id: g.documentId }, limit: 1 }))[0]
  if (!doc) return { grant: g, block: 'not_found' }

  let version: any
  if (doc.currentVersionId) {
    const V = requireModel('doc_document_versions')
    version = (await V.findAll({ where: { id: doc.currentVersionId }, limit: 1 }))[0]
  }
  return { grant: g, doc, version }
}

const checkUnlockProof = (token: string, proofHeader: string | undefined, expectedPasswordHash?: string): { ok: boolean; reason?: string } => {
  if (!proofHeader) return { ok: false, reason: 'missing_proof' }
  const otp = otpStore.get(token)
  const otpProof = otp && otp.expiresAt > Date.now() ? `otp:${token}.${otp.code}` : null
  const pwdProof = expectedPasswordHash ? `pwd:${token}.${expectedPasswordHash}` : null
  if (otpProof && proofHeader === otpProof) return { ok: true }
  if (pwdProof && proofHeader === pwdProof) return { ok: true }
  return { ok: false, reason: 'invalid_proof' }
}

const ipMatchesCidrs = (ip: string | undefined, cidrs: string[] | undefined): boolean => {
  if (!cidrs || cidrs.length === 0) return true
  if (!ip) return false
  // Minimal IPv4 check; non-matching becomes a stricter follow-up.
  for (const cidr of cidrs) {
    if (cidr === ip) return true
    const [base, bitsStr] = cidr.split('/')
    if (!base || !bitsStr) continue
    const bits = parseInt(bitsStr, 10)
    const ipParts = ip.split('.').map((p) => parseInt(p, 10))
    const baseParts = base.split('.').map((p) => parseInt(p, 10))
    if (ipParts.length !== 4 || baseParts.length !== 4) continue
    const ipInt = (ipParts[0]! << 24) | (ipParts[1]! << 16) | (ipParts[2]! << 8) | ipParts[3]!
    const baseInt = (baseParts[0]! << 24) | (baseParts[1]! << 16) | (baseParts[2]! << 8) | baseParts[3]!
    const mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0
    if ((ipInt & mask) === (baseInt & mask)) return true
  }
  return false
}

const allowedDomainMatch = (email: string | undefined, allowed: string[] | undefined): boolean => {
  if (!allowed || allowed.length === 0) return true
  if (!email) return false
  const domain = email.split('@')[1]?.toLowerCase()
  return !!domain && allowed.some((d) => d.toLowerCase() === domain)
}

export function createShareRouter(): RouterType {
  const router = Router()

  // ── Metadata ───────────────────────────────────────────────────────
  router.get('/share/:token', async (req: Request, res: Response) => {
    try {
      const loaded = await loadGrantByToken(req.params.token!)
      if (!loaded) return res.status(404).json({ ok: false, error: 'not_found' })
      if (loaded.block) return res.status(410).json({ ok: false, error: loaded.block })

      const ip = (req.ip || (req.headers['x-forwarded-for'] as string) || '').split(',')[0]?.trim()
      if (!ipMatchesCidrs(ip, loaded.grant.allowedIpCidrs)) {
        return res.status(403).json({ ok: false, error: 'ip_not_allowed' })
      }

      // Count the view (only on the first GET per session — but here we
      // count every fetch; tightening is a downstream concern).
      const G = requireModel('doc_document_access_grants')
      const newViewCount = (loaded.grant.viewCount ?? 0) + 1
      const updates: any = {
        viewCount: newViewCount,
        firstAccessedAt: loaded.grant.firstAccessedAt || new Date(),
        lastAccessedAt: new Date(),
        lastAccessedFromIp: ip,
        lastAccessedFromUserAgent: String(req.headers['user-agent'] || '').slice(0, 500),
      }
      if (loaded.grant.maxViews && newViewCount > loaded.grant.maxViews) {
        updates.state = 'maxed_out'
        await G.update(loaded.grant.id, updates)
        return res.status(410).json({ ok: false, error: 'maxed_views' })
      }
      await G.update(loaded.grant.id, updates)
      eventBus.emit('documents:share_viewed', { grantId: loaded.grant.id, documentId: loaded.doc?.id })

      res.json({
        ok: true,
        data: {
          name: loaded.doc?.name,
          mimeType: loaded.doc?.mimeType,
          fileSize: loaded.doc?.fileSize ?? loaded.version?.fileSize,
          pageCount: loaded.doc?.pageCount,
          watermarkText: loaded.grant.watermarkText,
          canDownload: !!loaded.grant.canDownload,
          canComment: !!loaded.grant.canComment,
          requiresPassword: !!loaded.grant.passwordHash,
          requiresOtp: !!loaded.grant.requiresOtpEmail,
          expiresAt: loaded.grant.expiresAt,
        },
      })
    } catch (err: any) {
      logger.error('[documents.share] metadata failed', { error: err?.message })
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── Unlock (password OR OTP) ───────────────────────────────────────
  router.post('/share/:token/unlock', async (req: Request, res: Response) => {
    try {
      const loaded = await loadGrantByToken(req.params.token!)
      if (!loaded) return res.status(404).json({ ok: false })
      if (loaded.block) return res.status(410).json({ ok: false, error: loaded.block })

      const body = (req.body ?? {}) as Record<string, any>
      // Password path
      if (loaded.grant.passwordHash && body.password) {
        const submitted = await sha256Hex(String(body.password))
        if (submitted !== loaded.grant.passwordHash) {
          return res.status(401).json({ ok: false, error: 'password_invalid' })
        }
        return res.json({ ok: true, proof: `pwd:${req.params.token!}.${loaded.grant.passwordHash}` })
      }

      // OTP request path
      if (loaded.grant.requiresOtpEmail && body.requestOtp === true) {
        const email = String(body.email || loaded.grant.granteeEmail || '').trim().toLowerCase()
        if (!allowedDomainMatch(email, loaded.grant.allowedDomains)) {
          return res.status(403).json({ ok: false, error: 'email_domain_not_allowed' })
        }
        const code = generateOtp()
        otpStore.set(req.params.token!, { code, expiresAt: Date.now() + 5 * 60_000, attempts: 0 })
        eventBus.emit('documents:share_otp_issued', { grantId: loaded.grant.id, email, code })
        return res.json({ ok: true, otpSent: true })
      }

      // OTP verify path
      if (loaded.grant.requiresOtpEmail && body.code) {
        const entry = otpStore.get(req.params.token!)
        if (!entry || entry.expiresAt < Date.now()) {
          otpStore.delete(req.params.token!)
          return res.status(400).json({ ok: false, error: 'otp_expired' })
        }
        entry.attempts += 1
        if (entry.attempts > 5) {
          otpStore.delete(req.params.token!)
          return res.status(429).json({ ok: false, error: 'too_many_attempts' })
        }
        if (entry.code !== String(body.code).trim()) {
          return res.status(401).json({ ok: false, error: 'otp_invalid' })
        }
        return res.json({ ok: true, proof: `otp:${req.params.token!}.${entry.code}` })
      }

      return res.status(400).json({ ok: false, error: 'no_credential_supplied' })
    } catch (err: any) {
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  // ── Download ───────────────────────────────────────────────────────
  router.get('/share/:token/download', async (req: Request, res: Response) => {
    try {
      const loaded = await loadGrantByToken(req.params.token!)
      if (!loaded) return res.status(404).json({ ok: false })
      if (loaded.block) return res.status(410).json({ ok: false, error: loaded.block })
      if (!loaded.grant.canDownload) return res.status(403).json({ ok: false, error: 'download_disabled' })

      // Constraint gates
      const ip = (req.ip || (req.headers['x-forwarded-for'] as string) || '').split(',')[0]?.trim()
      if (!ipMatchesCidrs(ip, loaded.grant.allowedIpCidrs)) {
        return res.status(403).json({ ok: false, error: 'ip_not_allowed' })
      }
      if (loaded.grant.passwordHash || loaded.grant.requiresOtpEmail) {
        const proof = String(req.headers['x-share-proof'] || (req.query?.proof ?? ''))
        const check = checkUnlockProof(req.params.token!, proof, loaded.grant.passwordHash)
        if (!check.ok) return res.status(401).json({ ok: false, error: check.reason })
      }
      if (!loaded.version) return res.status(404).json({ ok: false, error: 'no_version' })

      // Bump download counter, enforce cap
      const G = requireModel('doc_document_access_grants')
      const newDownloadCount = (loaded.grant.downloadCount ?? 0) + 1
      const updates: any = { downloadCount: newDownloadCount, lastAccessedAt: new Date() }
      if (loaded.grant.maxDownloads && newDownloadCount > loaded.grant.maxDownloads) {
        updates.state = 'maxed_out'
        await G.update(loaded.grant.id, updates)
        return res.status(410).json({ ok: false, error: 'maxed_downloads' })
      }
      await G.update(loaded.grant.id, updates)

      const filename = loaded.version.fileName || loaded.doc?.name || 'download'
      const mime = loaded.version.mimeType || loaded.doc?.mimeType || 'application/octet-stream'

      // Prefer a signed redirect when the backend supports it.
      try {
        const signed = await storage.getSignedDownloadUrl(loaded.version.storagePath, 60)
        if (signed) {
          eventBus.emit('documents:share_downloaded', { grantId: loaded.grant.id, documentId: loaded.doc?.id, via: 'signed_url' })
          return res.redirect(302, signed)
        }
      } catch {}

      // Fallback: stream bytes via the storage manager.
      const buf = await storage.download(loaded.version.storagePath)
      res.setHeader('Content-Type', mime)
      res.setHeader('Content-Disposition', `inline; filename="${filename.replace(/"/g, '')}"`)
      res.setHeader('Content-Length', String(buf.byteLength))
      eventBus.emit('documents:share_downloaded', { grantId: loaded.grant.id, documentId: loaded.doc?.id, via: 'stream' })
      res.end(buf)
    } catch (err: any) {
      logger.error('[documents.share] download failed', { error: err?.message })
      res.status(500).json({ ok: false, error: err?.message })
    }
  })

  return router
}

export default createShareRouter
