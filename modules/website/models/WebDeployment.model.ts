import { BaseModel, Model } from '@buildlish/core'

/**
 * WebDeployment — a published snapshot of a project.
 *
 * Each deployment captures the project's pages, nodes, themes, code components
 * and assets at a point in time, and records where it's served from. Supports
 * three deploy targets:
 *   - internal: served by this Next app via the renderer (default)
 *   - export:   bundle written to disk / object storage as a standalone Next.js project
 *   - external: pushed to a provider (Vercel / Netlify / Cloudflare Pages)
 *
 * Phase 2 ships the model + minimal "internal" deploy (just flip the page set
 * served). Export + external targets land in Phase 8.
 */
@Model({
  tableName: 'web_deployments',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebDeployment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    version: { type: 'string', length: 80 },

    target: {
      type: 'enum',
      enumName: 'web_deployment_target_enum',
      enum: ['internal', 'export', 'vercel', 'netlify', 'cloudflare', 'docker', 's3'],
      default: 'internal'
    },

    status: {
      type: 'enum',
      enumName: 'web_deployment_status_enum',
      enum: ['queued', 'building', 'live', 'failed', 'rolled_back'],
      default: 'queued'
    },

    // Snapshot — references to the exact node tree IDs at deploy time
    snapshot: { type: 'jsonb' },

    // Build output paths / URLs
    buildUrl: { type: 'string', length: 1000 },
    publicUrl: { type: 'string', length: 1000 },
    artifactUrl: { type: 'string', length: 1000 },

    buildLog: { type: 'text' },
    error: { type: 'text' },

    startedAt: { type: 'timestamptz' },
    finishedAt: { type: 'timestamptz' },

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
    { columns: ['target'] },
    { columns: ['status'] },
    { columns: ['createdAt'] }
  ]
}
