import { BaseModel, Model } from '@buildlish/core'

/**
 * Deployment — an immutable snapshot of what is running (or did run) in
 * an environment. Each Deployment captures:
 *   - the exact set of installed module versions
 *   - the runtime image / commit
 *   - the result of running migrations + seeds
 *
 * Rollback = mark a previous deployment active. The orchestrator picks
 * up the change and re-routes traffic; no new artifacts are built.
 *
 * Deployments are append-only. Failed or superseded rows are kept for
 * audit and rollback targets.
 */
@Model({
  tableName: 'platform_deployments',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class Deployment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    workspaceId: {
      type: 'uuid', required: true,
      reference: { table: 'platform_workspaces', field: 'id', onDelete: 'CASCADE' },
    },
    environmentId: {
      type: 'uuid', required: true,
      reference: { table: 'platform_environments', field: 'id', onDelete: 'CASCADE' },
    },

    sequence: {
      type: 'integer', required: true,
      help: 'Monotonic within environment. Human-friendly version label, e.g. #42.',
    },

    source: {
      type: 'enum',
      enumName: 'platform_deployment_source_enum',
      enum: ['console', 'cli', 'api', 'git', 'rollback', 'auto-heal'],
      default: 'console',
      required: true,
    },

    trigger: {
      type: 'enum',
      enumName: 'platform_deployment_trigger_enum',
      enum: ['module_install', 'module_update', 'module_remove', 'config_change', 'image_update', 'manual', 'rollback'],
      default: 'manual',
      required: true,
    },

    status: {
      type: 'enum',
      enumName: 'platform_deployment_status_enum',
      enum: ['queued', 'building', 'migrating', 'rolling_out', 'succeeded', 'failed', 'cancelled', 'superseded'],
      default: 'queued',
      required: true,
    },

    moduleVersions: {
      type: 'jsonb', required: true, default: '{}',
      help: 'Map of module code → pinned version, e.g. { "crm": "1.4.2", "accounting": "0.9.0" }.',
    },

    runtimeImage: {
      type: 'string', length: 500,
      help: 'Container image reference, e.g. ghcr.io/buildlish/runtime@sha256:...',
    },

    commitSha: { type: 'string', length: 64 },

    migrationLog: { type: 'text' },
    buildLog: { type: 'text' },
    rolloutLog: { type: 'text' },

    startedAt: { type: 'timestamptz' },
    finishedAt: { type: 'timestamptz' },
    durationMs: { type: 'integer' },

    rollbackOfId: {
      type: 'uuid',
      reference: { table: 'platform_deployments', field: 'id', onDelete: 'SET NULL' },
      help: 'Set when this deployment is a rollback target of a previous deployment.',
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['workspaceId'] },
    { columns: ['environmentId'] },
    { columns: ['environmentId', 'sequence'], unique: true },
    { columns: ['status'] },
    { columns: ['createdAt'] },
  ]
}
