import { BaseModel, Model } from '@buildlish/core'

/**
 * Project Client User — a portal user (external) linked to one or many
 * contacts/companies. Inspired by Ueeda's `ProjectUser` and Frappe's
 * `Portal User`. Bridges the gap between a `users` row (auth subject)
 * and the customer/supplier `contacts` row they represent in business
 * transactions.
 *
 * Project visibility is computed by joining this with
 * `project_collaborators` and `projects.partnerId`.
 */
@Model({
  tableName: 'project_client_users',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectClientUser extends BaseModel {
  static schema = {
    id:        { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    userId:    { type: 'uuid', required: true,
                 reference: { table: 'users', field: 'id', onDelete: 'CASCADE' } },
    contactId: { type: 'uuid',
                 reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' },
                 help: 'Primary contact this portal user represents' },
    companyContactId: { type: 'uuid',
                        reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' },
                        help: 'Parent company contact (for B2B portals)' },

    // ── Identity / display ──
    displayName:  { type: 'string', length: 200 },
    avatarUrl:    { type: 'url',    length: 1000 },
    timezone:     { type: 'string', length: 60 },
    locale:       { type: 'string', length: 12 },

    // ── Default portal preferences ──
    receiveStatusEmails:    { type: 'boolean', default: true },
    statusEmailFrequency: {
      type: 'enum',
      enumName: 'portal_email_freq_enum',
      enum: ['off', 'daily', 'weekly', 'biweekly', 'on_change'],
      default: 'weekly',
    },
    digestDay:    { type: 'string', length: 10, help: 'mon/tue/.../sun for weekly digest' },
    digestHour:   { type: 'integer', default: 9 },

    // ── Onboarding ──
    welcomeEmailSentAt: { type: 'datetime' },
    firstLoginAt:       { type: 'datetime' },
    lastLoginAt:        { type: 'datetime' },
    loginCount:         { type: 'integer', default: 0 },

    // ── Brand surface ──
    portalThemeId: { type: 'uuid', reference: { table: 'company_themes', field: 'id', onDelete: 'SET NULL' },
                     help: 'Override portal branding for this client' },

    isActive: { type: 'boolean', default: true },
    notes:    { type: 'text' },
  }

  static indexes = [
    { columns: ['userId'], unique: true },
    { columns: ['contactId'] },
    { columns: ['companyContactId'] },
  ]
}
