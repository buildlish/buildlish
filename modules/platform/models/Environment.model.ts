import { BaseModel, Model } from '@buildlish/core'

/**
 * Environment — an isolated Buildlish runtime within a workspace.
 *
 * Each environment has:
 *   - its own Postgres schema (or database, per `isolation`)
 *   - its own set of installed modules at pinned versions
 *   - its own subdomain ({env}.{workspace}.buildlish.app) and optionally
 *     custom domains via platform_domains
 *   - its own deployment history (rollbackable)
 *
 * `kind` distinguishes the role of the env (production / staging / dev /
 * preview). `tier` decides scheduling — share or dedicated compute.
 */
@Model({
  tableName: 'platform_environments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class Environment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    workspaceId: {
      type: 'uuid', required: true,
      reference: { table: 'platform_workspaces', field: 'id', onDelete: 'CASCADE' },
    },

    slug: {
      type: 'string', required: true, length: 63,
      help: 'Unique within the workspace. Default subdomain is {slug}.{workspace_slug}.buildlish.app.',
    },
    name: { type: 'string', required: true, length: 200 },

    kind: {
      type: 'enum',
      enumName: 'platform_environment_kind_enum',
      enum: ['production', 'staging', 'development', 'preview'],
      required: true,
      default: 'development',
    },

    tier: {
      type: 'enum',
      enumName: 'platform_environment_tier_enum',
      enum: ['shared', 'dedicated', 'isolated'],
      required: true,
      default: 'shared',
      help: 'shared = multi-tenant pool. dedicated = own container. isolated = own VM + Postgres.',
    },

    region: { type: 'string', length: 32, default: 'us-east-1' },

    status: {
      type: 'enum',
      enumName: 'platform_environment_status_enum',
      enum: ['provisioning', 'running', 'stopped', 'sleeping', 'failed', 'deleting'],
      default: 'provisioning',
      required: true,
    },

    runtimeUrl: {
      type: 'string', length: 500,
      help: 'Internal URL the platform router proxies to. e.g. https://runtime-abc123.internal.buildlish.app',
    },
    publicHost: {
      type: 'string', length: 253,
      help: 'Default public host. e.g. dev.acme.buildlish.app',
    },

    activeDeploymentId: {
      type: 'uuid',
      reference: { table: 'platform_deployments', field: 'id', onDelete: 'SET NULL' },
    },

    settings: { type: 'jsonb', help: 'Env-specific runtime settings (LOG_LEVEL, feature flags, secrets refs).' },
    metadata: { type: 'jsonb' },

    lastDeployedAt: { type: 'timestamptz' },
    sleepingSince: { type: 'timestamptz' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['workspaceId'] },
    { columns: ['workspaceId', 'slug'], unique: true },
    { columns: ['status'] },
    { columns: ['kind'] },
    { columns: ['publicHost'] },
  ]
}
