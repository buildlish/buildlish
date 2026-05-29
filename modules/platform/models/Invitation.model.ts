import { BaseModel, Model } from '@buildlish/core'

/**
 * Invitation — a pending or accepted invite to join a workspace.
 *
 * Two flows are supported:
 *   1. Existing user — `userId` is set when an account already exists for
 *      the email; the invite shows up in their app.buildlish.com inbox.
 *   2. New user — only `email` is set; accepting the invite creates the
 *      user and the member row atomically.
 *
 * Tokens are single-use; revoked invites stay in the table for audit but
 * `status` flips and the token will no longer accept.
 */
@Model({
  tableName: 'platform_invitations',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class Invitation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    workspaceId: {
      type: 'uuid', required: true,
      reference: { table: 'platform_workspaces', field: 'id', onDelete: 'CASCADE' },
    },

    email: { type: 'string', required: true, length: 320 },
    userId: {
      type: 'uuid',
      reference: { table: 'users', field: 'id', onDelete: 'SET NULL' },
      help: 'Set when an account already exists for the email at send-time.',
    },

    role: {
      type: 'enum',
      enumName: 'platform_invitation_role_enum',
      enum: ['admin', 'developer', 'billing', 'viewer'],
      required: true,
      default: 'developer',
    },

    token: {
      type: 'string', required: true, unique: true, length: 120,
      help: 'Single-use opaque token embedded in the invite link.',
    },

    status: {
      type: 'enum',
      enumName: 'platform_invitation_status_enum',
      enum: ['pending', 'accepted', 'expired', 'revoked'],
      default: 'pending',
      required: true,
    },

    expiresAt: { type: 'timestamptz', required: true },
    acceptedAt: { type: 'timestamptz' },
    revokedAt: { type: 'timestamptz' },

    invitedBy: {
      type: 'uuid', required: true,
      reference: { table: 'users', field: 'id', onDelete: 'RESTRICT' },
    },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['workspaceId'] },
    { columns: ['email'] },
    { columns: ['token'] },
    { columns: ['status'] },
  ]
}
