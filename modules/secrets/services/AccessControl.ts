/**
 * AccessControl — answers "can this actor read/use/manage this secret?".
 *
 * Combines:
 *   - Owner-scope match (user owns user-scoped secrets; company members
 *     can read company-scoped secrets; system requires admin role)
 *   - Explicit SecretShare grants
 *   - Module attribution (modules that ask via their moduleCode + ctx user)
 *
 * Intentionally pessimistic — anything ambiguous defaults to deny.
 */

import { SecretShare } from '../models/SecretShare.model'

export interface SecretActorContext {
  userId?: string
  companyId?: string
  projectId?: string
  moduleCode?: string
  /** When called from an HTTP route this is the request env (prod/staging/dev). */
  environment?: string
  /** Role names the user has — used for system-scope grants. */
  roles?: string[]
  /** Group ids the user belongs to. */
  groupIds?: string[]
  /** Set when the caller has explicit admin override (system service account). */
  isAdmin?: boolean
}

type Permission = 'read' | 'use' | 'manage' | 'rotate'

export class AccessControl {
  /**
   * Owner-scope test — true when the actor *is* the owner of the secret
   * by virtue of scope membership.
   */
  static isOwner(secret: any, ctx: SecretActorContext): boolean {
    if (ctx.isAdmin) return true
    switch (secret.scope) {
      case 'system':
        return !!ctx.isAdmin || (ctx.roles ?? []).some((r) => /admin|superuser/i.test(r))
      case 'user':
        return !!ctx.userId && secret.userId === ctx.userId
      case 'company':
        return !!ctx.companyId && secret.companyId === ctx.companyId
      case 'project':
        return !!ctx.projectId && secret.projectId === ctx.projectId
      case 'module':
        return !!ctx.moduleCode && secret.moduleCode === ctx.moduleCode
      default:
        return false
    }
  }

  /**
   * Has at least the requested permission via owner scope or an explicit share.
   */
  static async can(secret: any, ctx: SecretActorContext, required: Permission): Promise<boolean> {
    if (!secret) return false
    if (ctx.isAdmin) return true
    if (this.isOwner(secret, ctx)) return true

    // Check explicit shares
    const shares: any[] = await SecretShare.findAll({
      where: { secretId: secret.id, status: 'active' } as never,
      limit: 200,
    }).catch(() => [])

    const now = Date.now()
    for (const share of shares) {
      if (share.expiresAt && new Date(share.expiresAt).getTime() < now) continue
      if (share.environment && ctx.environment && share.environment !== ctx.environment) continue
      if (!this.matchesGrantee(share, ctx)) continue
      if (this.permissionImplies(share.permission, required)) return true
    }

    return false
  }

  private static matchesGrantee(share: any, ctx: SecretActorContext): boolean {
    switch (share.granteeType) {
      case 'user':
        return !!ctx.userId && share.granteeId === ctx.userId
      case 'group':
        return (ctx.groupIds ?? []).includes(share.granteeId)
      case 'role':
        return (ctx.roles ?? []).includes(share.granteeId)
      case 'company':
        return !!ctx.companyId && share.granteeId === ctx.companyId
      case 'module':
        return !!ctx.moduleCode && share.granteeId === ctx.moduleCode
      case 'project':
        return !!ctx.projectId && share.granteeId === ctx.projectId
      default:
        return false
    }
  }

  /**
   * Permission lattice — higher permissions imply lower ones.
   *   manage > rotate > use > read
   */
  private static permissionImplies(granted: string, required: Permission): boolean {
    const order: Record<string, number> = { read: 1, use: 2, rotate: 3, manage: 4 }
    return (order[granted] ?? 0) >= (order[required] ?? 0)
  }
}
