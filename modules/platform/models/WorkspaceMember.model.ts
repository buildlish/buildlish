import { BaseModel, Model } from '@buildlish/core'

/**
 * WorkspaceMember — joins a User to a Workspace with a role and per-
 * environment access scope.
 *
 * Roles are intentionally coarse at this layer (owner / admin / developer
 * / billing / viewer). Fine-grained ACL inside each environment lives in
 * modules/base record_rules + permissions, scoped by tenant.
 *
 * `environmentScopes` is optional — when null, the member can see every
 * environment in the workspace. When an array, only the listed env IDs
 * are visible (e.g. a contractor with prod read-only, full dev access).
 */
@Model({
  tableName: 'platform_workspace_members',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class WorkspaceMember extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    workspaceId: {
      type: 'uuid', required: true,
      reference: { table: 'platform_workspaces', field: 'id', onDelete: 'CASCADE' },
    },
    userId: {
      type: 'uuid', required: true,
      reference: { table: 'users', field: 'id', onDelete: 'CASCADE' },
    },

    role: {
      type: 'enum',
      enumName: 'platform_workspace_member_role_enum',
      enum: ['owner', 'admin', 'developer', 'billing', 'viewer'],
      required: true,
      default: 'viewer',
    },

    environmentScopes: {
      type: 'jsonb',
      help: 'Optional array of environment IDs this member can see. null = all environments.',
    },

    invitedBy: {
      type: 'uuid',
      reference: { table: 'users', field: 'id', onDelete: 'SET NULL' },
    },
    joinedAt: { type: 'timestamptz' },
    lastSeenAt: { type: 'timestamptz' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['workspaceId'] },
    { columns: ['userId'] },
    { columns: ['workspaceId', 'userId'], unique: true },
    { columns: ['role'] },
  ]
}
