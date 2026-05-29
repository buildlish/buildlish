import { Request, Response, Router } from 'express'
import { VersionService } from '@buildlish/core'

const router: Router = Router()

/**
 * Resource Versions API — universal timeline + diff + rollback for any
 * versionable resource (modules, records, definitions, configs).
 *
 *   GET    /api/versions/:type/:id              — timeline (newest first)
 *   GET    /api/versions/:type/:id/at/:n        — snapshot at version n
 *   GET    /api/versions/:type/:id/latest       — head of the timeline
 *   GET    /api/versions/diff/:fromId/:toId     — JSON diff between two versions
 *   POST   /api/versions/:versionId/rollback    — append a rolled_back event
 *
 * `:type` follows the standard naming: `module`, `record:<table>`, etc.
 * Encode slashes in URLs (`record%3Acrm_leads`) or use `record.crm_leads`
 * — the route accepts both forms and normalizes on read.
 */

const normalizeType = (raw: string | undefined): string => (raw || '').replace(/^record\./, 'record:')
const param = (raw: string | undefined): string => raw || ''

router.get('/:type/:id', async (req: Request, res: Response): Promise<void> => {
  try {
    const limit = Math.min(parseInt(String(req.query.limit ?? '100'), 10) || 100, 500)
    const branch = (req.query.branch as string) || 'main'
    const history = await VersionService.history(normalizeType(req.params.type), param(req.params.id), { branch, limit })
    res.json({ success: true, data: history, count: history.length })
  } catch (e: any) {
    res.status(500).json({ success: false, error: e?.message || 'Failed to load history' })
  }
})

router.get('/:type/:id/latest', async (req: Request, res: Response): Promise<void> => {
  try {
    const branch = (req.query.branch as string) || 'main'
    const latest = await VersionService.latest(normalizeType(req.params.type), param(req.params.id), branch)
    if (!latest) { res.status(404).json({ success: false, error: 'No versions recorded' }); return }
    res.json({ success: true, data: latest })
  } catch (e: any) {
    res.status(500).json({ success: false, error: e?.message || 'Failed to load latest version' })
  }
})

router.get('/:type/:id/at/:n', async (req: Request, res: Response): Promise<void> => {
  try {
    const n = parseInt(param(req.params.n), 10)
    if (!Number.isFinite(n) || n < 1) { res.status(400).json({ success: false, error: 'Version number must be a positive integer' }); return }
    const branch = (req.query.branch as string) || 'main'
    const version = await VersionService.at(normalizeType(req.params.type), param(req.params.id), n, branch)
    if (!version) { res.status(404).json({ success: false, error: `Version ${n} not found` }); return }
    res.json({ success: true, data: version })
  } catch (e: any) {
    res.status(500).json({ success: false, error: e?.message || 'Failed to load version' })
  }
})

router.get('/diff/:fromId/:toId', async (req: Request, res: Response): Promise<void> => {
  try {
    const diff = await VersionService.diff(param(req.params.fromId), param(req.params.toId))
    res.json({ success: true, data: diff })
  } catch (e: any) {
    res.status(500).json({ success: false, error: e?.message || 'Failed to diff versions' })
  }
})

router.post('/:versionId/rollback', async (req: Request, res: Response): Promise<void> => {
  try {
    // Note: this records the rollback event in the version log but does
    // NOT apply the snapshot — that's domain-specific (a module rollback
    // means re-install; a record rollback means UPDATE). Callers that
    // want apply-semantics should use a domain-specific endpoint.
    const user = (req as any).user
    const result = await VersionService.rollback(param(req.params.versionId), {
      actorUserId: user?.id,
      actorName: user?.name || user?.email,
      summary: req.body?.summary,
      metadata: req.body?.metadata,
    })
    if (!result) { res.status(404).json({ success: false, error: 'Version not found' }); return }
    res.json({ success: true, data: result })
  } catch (e: any) {
    res.status(500).json({ success: false, error: e?.message || 'Failed to rollback' })
  }
})

export default router
