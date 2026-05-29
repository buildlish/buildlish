import { ModelRegistry } from '@buildlish/core'

/**
 * PortalScope — server-side query helper that returns the set of project
 * ids a portal user can see.
 *
 * Visibility rules:
 *   1) Projects where `partnerId` matches one of the user's contact ids
 *      (the user IS the customer on the project).
 *   2) Projects with an active ProjectCollaborator pointing to the user
 *      (explicitly invited).
 *   3) Projects with an active ProjectCollaborator pointing to one of
 *      the user's contacts (invited as a contact, not a user).
 *
 * All other records (tasks, milestones, documents, etc.) inherit
 * visibility from the project's scope; the per-collaborator `canSee*`
 * flags filter what tabs the UI renders.
 */
export class PortalScope {
  /** Project ids the user can see — null = no projects (deny everything). */
  static async visibleProjectIds(userId: string): Promise<string[] | null> {
    const ClientUser = ModelRegistry.get('project_client_users') as any
    const Collaborator = ModelRegistry.get('project_collaborators') as any
    const Project = ModelRegistry.get('projects') as any
    if (!ClientUser || !Collaborator || !Project) return null

    const cu: any = await ClientUser.findOne({ where: { userId, isActive: true } })
    const contactIds: string[] = []
    if (cu?.contactId) contactIds.push(cu.contactId)
    if (cu?.companyContactId) contactIds.push(cu.companyContactId)

    const ids = new Set<string>()

    // 1) Projects whose partner is one of my contacts
    if (contactIds.length) {
      const owned: any[] = await Project.find({ where: { partnerId: { $in: contactIds } } })
      for (const p of owned) ids.add(p.id)
    }

    // 2) Direct collaborator invitations on my user
    const directCollabs: any[] = await Collaborator.find({
      where: { userId, revokedAt: null },
    })
    for (const c of directCollabs) ids.add(c.projectId)

    // 3) Collaborator invitations on my contact (B2B)
    if (contactIds.length) {
      const contactCollabs: any[] = await Collaborator.find({
        where: { contactId: { $in: contactIds }, revokedAt: null },
      })
      for (const c of contactCollabs) ids.add(c.projectId)
    }

    return [...ids]
  }

  /** Effective per-tab permissions for a (user, project) pair. */
  static async permissionsFor(userId: string, projectId: string) {
    const Collaborator = ModelRegistry.get('project_collaborators') as any
    if (!Collaborator) return null

    const c: any = await Collaborator.findOne({ where: { userId, projectId, revokedAt: null } })
    if (!c) {
      // No collaborator row → owner-of-project case (still allow the basics).
      return {
        accessLevel: 'read_only',
        canSeeTasks: true, canSeeMilestones: true, canSeeDocuments: true,
        canSeeRisks: false, canSeeBudget: false, canSeeTimesheets: false,
        canSeeInvoices: true, canSeeTeam: true, canComment: false,
        canUploadDocuments: false, canApproveDocs: false,
      }
    }
    return {
      accessLevel: c.accessLevel,
      canSeeTasks: c.canSeeTasks, canSeeMilestones: c.canSeeMilestones,
      canSeeDocuments: c.canSeeDocuments, canSeeRisks: c.canSeeRisks,
      canSeeBudget: c.canSeeBudget, canSeeTimesheets: c.canSeeTimesheets,
      canSeeInvoices: c.canSeeInvoices, canSeeTeam: c.canSeeTeam,
      canComment: c.canComment, canUploadDocuments: c.canUploadDocuments,
      canApproveDocs: c.canApproveDocs,
    }
  }
}
