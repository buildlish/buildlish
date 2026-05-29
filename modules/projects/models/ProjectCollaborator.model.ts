import { BaseModel, Model } from '@buildlish/core'

/**
 * Collaborator — explicit access grant for a single user to one project.
 *
 * Distinct from ProjectMember (which models *staffing* — role + rate +
 * allocation). Collaborators are *access only* and are how the project
 * portal grants a client/external user read or edit rights to a shared
 * project. Granular enough to grant "see tasks but not budget".
 */
@Model({
  tableName: 'project_collaborators',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectCollaborator extends BaseModel {
  static schema = {
    id:        { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    projectId: { type: 'uuid', required: true,
                 reference: { table: 'projects', field: 'id', onDelete: 'CASCADE' } },

    // Either a user OR a contact (external party) — exactly one.
    userId:    { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },
    contactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'CASCADE' } },
    email:     { type: 'email', length: 254,
                 help: 'For invite-by-email before they register' },

    accessLevel: {
      type: 'enum',
      enumName: 'project_collaborator_access_enum',
      enum: ['read_only', 'comment', 'edit', 'admin'],
      default: 'read_only',
      required: true,
    },

    // ── Granular toggles (override default for the access level) ──
    canSeeTasks:        { type: 'boolean', default: true },
    canSeeMilestones:   { type: 'boolean', default: true },
    canSeeDocuments:    { type: 'boolean', default: true },
    canSeeRisks:        { type: 'boolean', default: false },
    canSeeBudget:       { type: 'boolean', default: false },
    canSeeTimesheets:   { type: 'boolean', default: false },
    canSeeInvoices:     { type: 'boolean', default: true },
    canSeeTeam:         { type: 'boolean', default: true },
    canComment:         { type: 'boolean', default: false },
    canUploadDocuments: { type: 'boolean', default: false },
    canApproveDocs:     { type: 'boolean', default: false },

    // ── Identity ──
    invitedById:  { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    invitedAt:    { type: 'datetime', default: 'CURRENT_TIMESTAMP' },
    acceptedAt:   { type: 'datetime' },
    revokedAt:    { type: 'datetime' },
    lastSeenAt:   { type: 'datetime' },

    label: { type: 'string', length: 100, help: 'Display label — e.g. "Client lead", "Stakeholder"' },
    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['projectId', 'userId'], unique: true, where: '"userId" IS NOT NULL' },
    { columns: ['projectId', 'contactId'] },
    { columns: ['email'] },
  ]
}
