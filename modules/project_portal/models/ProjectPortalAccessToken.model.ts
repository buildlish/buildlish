import { BaseModel, Model } from '@buildlish/core'

/**
 * Portal Access Token — magic-link invite for a client/contact who
 * doesn't have a user account yet. The token redeems into a session and
 * either auto-creates a `users` row (passwordless flow) or attaches to
 * an existing one.
 *
 * Scope is narrow on purpose: token always grants access to ONE project
 * for ONE contact (no broad "portal access" tokens that survive
 * indefinitely).
 */
@Model({
  tableName: 'project_portal_access_tokens',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ProjectPortalAccessToken extends BaseModel {
  static schema = {
    id:    { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    token: { type: 'string', required: true, length: 64, unique: true,
             help: 'URL-safe random 32-byte string' },

    // ── What it grants access to ──
    projectId:      { type: 'uuid', required: true,
                      reference: { table: 'projects', field: 'id', onDelete: 'CASCADE' } },
    collaboratorId: { type: 'uuid',
                      reference: { table: 'project_collaborators', field: 'id', onDelete: 'CASCADE' },
                      help: 'The collaborator record activated on redemption' },

    // ── Who it's for ──
    inviteeEmail:    { type: 'email',  length: 254, required: true },
    inviteeName:     { type: 'string', length: 200 },
    inviteeContactId:{ type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },

    // ── Lifecycle ──
    state: {
      type: 'enum',
      enumName: 'portal_token_state_enum',
      enum: ['active', 'redeemed', 'expired', 'revoked'],
      default: 'active',
      required: true,
    },
    expiresAt:  { type: 'datetime', required: true,
                  help: 'Default: invite + 14 days' },
    redeemedAt: { type: 'datetime' },
    redeemedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    revokedAt:  { type: 'datetime' },
    revokedById:{ type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ── Audit ──
    issuedById: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    issuerIp:   { type: 'string', length: 60 },
    redeemerIp: { type: 'string', length: 60 },
    redeemerUserAgent: { type: 'string', length: 500 },
    useCount:   { type: 'integer', default: 0 },
    maxUses:    { type: 'integer', default: 1 },

    message:    { type: 'text', help: 'Optional message shown to invitee' },
  }

  static indexes = [
    { columns: ['token'], unique: true },
    { columns: ['inviteeEmail'] },
    { columns: ['projectId', 'state'] },
    { columns: ['state', 'expiresAt'] },
  ]
}
