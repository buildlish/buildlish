import { BaseModel, Model } from '@buildlish/core'

/**
 * ApiKey — programmatic access to an environment (or workspace).
 *
 * Two scopes:
 *   - workspace-scoped (environmentId null) — used by the CLI / SDK to
 *     list and manage environments, trigger deployments
 *   - environment-scoped (environmentId set) — calls into the tenant
 *     runtime API on behalf of an automation
 *
 * Only `tokenPrefix` and `tokenHash` are stored; the full secret is shown
 * once at create-time. Rotation is "create new, revoke old".
 */
@Model({
  tableName: 'platform_api_keys',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class ApiKey extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    workspaceId: {
      type: 'uuid', required: true,
      reference: { table: 'platform_workspaces', field: 'id', onDelete: 'CASCADE' },
    },
    environmentId: {
      type: 'uuid',
      reference: { table: 'platform_environments', field: 'id', onDelete: 'CASCADE' },
      help: 'Null = workspace-scoped key (CLI, SDK control plane). Set = scoped to one runtime.',
    },

    name: { type: 'string', required: true, length: 200 },

    tokenPrefix: {
      type: 'string', required: true, length: 16,
      help: 'First 8–12 chars of the token shown in lists so users can recognise their key.',
    },
    tokenHash: {
      type: 'string', required: true, unique: true, length: 128,
      help: 'SHA-256 of the full token. The full token is shown once at creation and never stored.',
    },

    scopes: {
      type: 'jsonb', required: true, default: '[]',
      help: "Array of permission strings. e.g. ['deployments:write', 'envs:read'].",
    },

    status: {
      type: 'enum',
      enumName: 'platform_api_key_status_enum',
      enum: ['active', 'revoked', 'expired'],
      default: 'active',
      required: true,
    },

    expiresAt: { type: 'timestamptz' },
    lastUsedAt: { type: 'timestamptz' },
    lastUsedIp: { type: 'string', length: 45 },
    revokedAt: { type: 'timestamptz' },
    revokedBy: {
      type: 'uuid',
      reference: { table: 'users', field: 'id', onDelete: 'SET NULL' },
    },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['workspaceId'] },
    { columns: ['environmentId'] },
    { columns: ['tokenHash'] },
    { columns: ['status'] },
  ]
}
