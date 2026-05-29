import { BaseModel, Model } from '@buildlish/core'

/**
 * WebSandbox — tracks an active E2B (or local) sandbox used for live preview
 * and Bolt.new-style code execution.
 *
 * One sandbox can host multiple preview sessions for the same project. The
 * SandboxService creates/destroys these and writes the project's materialized
 * Next.js source into them.
 */
@Model({
  tableName: 'web_sandboxes',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebSandbox extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', length: 200 },

    provider: {
      type: 'enum',
      enumName: 'web_sandbox_provider_enum',
      enum: ['e2b', 'local', 'stackblitz', 'codesandbox'],
      default: 'e2b'
    },

    // Provider-side sandbox id (e2b returns one we have to track)
    externalId: { type: 'string', length: 200 },

    template: { type: 'string', length: 100 },

    status: {
      type: 'enum',
      enumName: 'web_sandbox_status_enum',
      enum: ['starting', 'ready', 'busy', 'paused', 'destroyed', 'failed'],
      default: 'starting'
    },

    previewUrl: { type: 'string', length: 1000 },
    devUrl: { type: 'string', length: 1000 },

    // Last materialized snapshot — keeps track of what's actually inside
    snapshotHash: { type: 'string', length: 128 },

    error: { type: 'text' },

    // Auto-destroy after this many seconds of inactivity (E2B caps at ~24h)
    ttlSeconds: { type: 'integer', default: 3600 },
    lastActivityAt: { type: 'timestamptz' },
    expiresAt: { type: 'timestamptz' },

    projectId: {
      type: 'uuid',
      required: true,
      reference: { table: 'web_projects', field: 'id', onDelete: 'CASCADE' }
    },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['projectId'] },
    { columns: ['status'] },
    { columns: ['provider'] },
    { columns: ['expiresAt'] }
  ]
}
