import { BaseModel, Model } from '@buildlish/core'

/**
 * ModuleInstall — which Buildlish modules are installed in a given
 * environment, at what version, and with what install-time config.
 *
 * This is the persistent declaration. The actual rollout (running
 * migrations, hot-reloading the module loader) happens via a Deployment
 * that the orchestrator picks up after a row in this table changes.
 *
 * `targetVersion` vs `installedVersion`: targetVersion is what the user
 * wants; installedVersion is what is actually live. The orchestrator
 * reconciles them.
 */
@Model({
  tableName: 'platform_module_installs',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class ModuleInstall extends BaseModel {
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

    moduleCode: {
      type: 'string', required: true, length: 80,
      help: 'Matches manifest.code. e.g. "crm", "accounting", "blog".',
    },

    targetVersion: {
      type: 'string', required: true, length: 32,
      help: 'Desired version. Use "latest" to auto-track stable releases.',
    },
    installedVersion: {
      type: 'string', length: 32,
      help: 'Version actually live. Lags targetVersion until the orchestrator finishes a deployment.',
    },

    status: {
      type: 'enum',
      enumName: 'platform_module_install_status_enum',
      enum: ['pending', 'installing', 'installed', 'updating', 'failed', 'uninstalling'],
      default: 'pending',
      required: true,
    },

    autoUpdate: {
      type: 'boolean', default: false,
      help: 'If true, patch releases of the module are applied automatically on next deploy.',
    },

    config: { type: 'jsonb', help: 'Install-time config exposed by the module manifest (e.g. integration credentials, feature toggles).' },
    lastError: { type: 'text' },

    installedAt: { type: 'timestamptz' },
    lastUpdatedAt: { type: 'timestamptz' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['workspaceId'] },
    { columns: ['environmentId'] },
    { columns: ['environmentId', 'moduleCode'], unique: true },
    { columns: ['status'] },
  ]
}
