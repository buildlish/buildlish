import { ModelRegistry, eventBus, logger } from '@buildlish/core'
import { randomBytes } from 'crypto'

export interface InviteParams {
  projectId: string
  email: string
  name?: string
  contactId?: string
  accessLevel?: 'read_only' | 'comment' | 'edit' | 'admin'
  permissionOverrides?: Record<string, boolean>
  message?: string
  issuedById: string
  issuerIp?: string
  ttlDays?: number
}

/**
 * Send a portal invite. Creates (or reuses) a ProjectCollaborator row in
 * the "invited but not yet accepted" state, then issues a token the
 * invitee can use to set their password / sign in.
 */
export class InviteService {
  static async invite(p: InviteParams) {
    const Collaborator = ModelRegistry.get('project_collaborators') as any
    const Token = ModelRegistry.get('project_portal_access_tokens') as any
    if (!Collaborator || !Token) throw new Error('Portal models not registered')

    // Reuse collaborator if already invited & not revoked
    let collab: any = await Collaborator.findOne({
      where: { projectId: p.projectId, email: p.email, revokedAt: null },
    })
    if (!collab) {
      collab = await Collaborator.create({
        projectId: p.projectId,
        email: p.email,
        contactId: p.contactId,
        accessLevel: p.accessLevel ?? 'read_only',
        invitedById: p.issuedById,
        invitedAt: new Date(),
        ...(p.permissionOverrides ?? {}),
      })
    }

    const ttl = p.ttlDays ?? 14
    const expiresAt = new Date(Date.now() + ttl * 86400000)
    const token = randomBytes(32).toString('base64url')

    const accessToken = await Token.create({
      token,
      projectId: p.projectId,
      collaboratorId: collab.id,
      inviteeEmail: p.email,
      inviteeName: p.name,
      inviteeContactId: p.contactId,
      message: p.message,
      issuedById: p.issuedById,
      issuerIp: p.issuerIp,
      expiresAt,
      state: 'active',
    })

    eventBus.emit('project:portal_invited', { tokenId: accessToken.id, email: p.email, projectId: p.projectId })
    logger.info(`[portal] invited ${p.email} to project ${p.projectId} (expires ${expiresAt.toISOString()})`)

    return { token, expiresAt, collaboratorId: collab.id }
  }

  static async redeem(token: string, userId: string, ip?: string, userAgent?: string) {
    const Token = ModelRegistry.get('project_portal_access_tokens') as any
    const Collaborator = ModelRegistry.get('project_collaborators') as any
    if (!Token || !Collaborator) throw new Error('Portal models not registered')

    const t: any = await Token.findOne({ where: { token, state: 'active' } })
    if (!t) throw new Error('Invalid or already-used invite')
    if (new Date(t.expiresAt) < new Date()) {
      await Token.update(t.id, { state: 'expired' })
      throw new Error('Invite expired')
    }

    await Token.update(t.id, {
      state: 'redeemed',
      redeemedAt: new Date(),
      redeemedByUserId: userId,
      redeemerIp: ip,
      redeemerUserAgent: userAgent,
      useCount: (t.useCount || 0) + 1,
    })
    await Collaborator.update(t.collaboratorId, {
      userId,
      acceptedAt: new Date(),
    })

    eventBus.emit('project:portal_redeemed', { tokenId: t.id, userId, projectId: t.projectId })
    return { projectId: t.projectId, collaboratorId: t.collaboratorId }
  }

  static async revoke(tokenId: string, byUserId: string) {
    const Token = ModelRegistry.get('project_portal_access_tokens') as any
    if (!Token) throw new Error('Portal models not registered')
    await Token.update(tokenId, { state: 'revoked', revokedAt: new Date(), revokedById: byUserId })
  }
}
