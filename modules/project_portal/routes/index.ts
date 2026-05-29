import type { Express } from '@buildlish/core'
import { ModelRegistry } from '@buildlish/core'
import { PortalScope } from '../services/PortalScope'
import { InviteService } from '../services/InviteService'

/**
 * Custom HTTP routes for the project portal.
 *
 * Generic CRUD is already handled by ApiRouter (mounted by the module's
 * generateApis). These routes cover what generic CRUD can't:
 *   - Portal-scoped lists (filtered by PortalScope)
 *   - Magic-link issuance and redemption
 *   - Project detail rollup (single call returns everything the portal needs)
 */
export const mountPortalRoutes = async (app: Express): Promise<void> => {
  // ── Scope listing ──
  app.get('/api/v1/portal/projects', requireAuth, async (req: any, res: any) => {
    const ids = await PortalScope.visibleProjectIds(req.user.id)
    if (!ids?.length) return res.json({ data: [], total: 0 })
    const Project = ModelRegistry.get('projects') as any
    const projects = await Project.find({
      where: { id: { $in: ids } },
      orderBy: [{ priority: 'DESC' }, { endDate: 'ASC' }],
    })
    res.json({ data: projects, total: projects.length })
  })

  // ── Project detail (rollup) ──
  app.get('/api/v1/portal/projects/:id', requireAuth, async (req: any, res: any) => {
    const allowed = await PortalScope.visibleProjectIds(req.user.id)
    if (!allowed?.includes(req.params.id)) return res.status(403).json({ error: 'forbidden' })

    const perms = await PortalScope.permissionsFor(req.user.id, req.params.id)
    const Project = ModelRegistry.get('projects') as any
    const Milestone = ModelRegistry.get('project_milestones') as any
    const Task = ModelRegistry.get('project_tasks') as any
    const Update = ModelRegistry.get('project_updates') as any
    const Doc = ModelRegistry.get('project_documents') as any

    const project = await Project.findById(req.params.id)
    const milestones = perms?.canSeeMilestones
      ? await Milestone.find({ where: { projectId: req.params.id }, orderBy: [{ sequence: 'ASC' }] })
      : []
    const tasks = perms?.canSeeTasks
      ? await Task.find({ where: { projectId: req.params.id, state: { $ne: 'cancelled' } }, orderBy: [{ sequence: 'ASC' }] })
      : []
    const updates = await Update.find({
      where: { projectId: req.params.id, isPublished: true, visibleToClient: true },
      orderBy: [{ updateDate: 'DESC' }],
      limit: 10,
    })
    const documents = perms?.canSeeDocuments
      ? await Doc.find({
          where: { projectId: req.params.id, isClientFacing: true, isLatest: true },
          orderBy: [{ createdAt: 'DESC' }],
        })
      : []

    // Visit log
    const Visit = ModelRegistry.get('project_portal_visits') as any
    if (Visit) {
      Visit.create({
        userId: req.user.id,
        projectId: req.params.id,
        page: 'project_detail',
        routePath: req.originalUrl,
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      }).catch(() => {})
    }

    res.json({ project, milestones, tasks, updates, documents, permissions: perms })
  })

  // ── Invite ──
  app.post('/api/v1/portal/invites', requireAuth, async (req: any, res: any) => {
    const { projectId, email, name, contactId, accessLevel, message, permissionOverrides } = req.body
    if (!projectId || !email) return res.status(400).json({ error: 'projectId and email required' })
    const result = await InviteService.invite({
      projectId, email, name, contactId, accessLevel, message, permissionOverrides,
      issuedById: req.user.id,
      issuerIp: req.ip,
    })
    res.json({
      ...result,
      magicLinkUrl: `${req.protocol}://${req.get('host')}/portal/accept-invite?token=${result.token}`,
    })
  })

  // ── Redeem ──
  app.post('/api/v1/portal/invites/redeem', requireAuth, async (req: any, res: any) => {
    const { token } = req.body
    if (!token) return res.status(400).json({ error: 'token required' })
    const result = await InviteService.redeem(token, req.user.id, req.ip, req.get('user-agent'))
    res.json(result)
  })

  // ── Submit feedback / NPS ──
  app.post('/api/v1/portal/feedback', requireAuth, async (req: any, res: any) => {
    const Feedback = ModelRegistry.get('project_portal_feedback') as any
    const { projectId, kind, subject, body, rating, aboutModel, aboutId } = req.body
    const allowed = await PortalScope.visibleProjectIds(req.user.id)
    if (!allowed?.includes(projectId)) return res.status(403).json({ error: 'forbidden' })
    const fb = await Feedback.create({
      projectId, kind, subject, body, rating,
      aboutModel, aboutId,
      fromUserId: req.user.id,
      state: 'new',
    })
    res.json(fb)
  })
}

// ── Inline auth guard — replaced at boot with the real middleware ──
const requireAuth = (req: any, res: any, next: any) => {
  if (!req.user) return res.status(401).json({ error: 'auth required' })
  next()
}
