import { BaseModel, Model } from '@buildlish/core'

/**
 * WebExportJob — a request to materialize a project as a standalone Next.js
 * project ZIP. Backed by JobsService.task('website.export') for durability.
 *
 * Distinct from WebDeployment because exports are *artifacts*, not running
 * services. Deployments may consume an export.
 */
@Model({
  tableName: 'web_export_jobs',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebExportJob extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', length: 200 },

    exportType: {
      type: 'enum',
      enumName: 'web_export_job_type_enum',
      enum: ['nextjs', 'static_html', 'remix', 'astro'],
      default: 'nextjs'
    },

    // Options passed to the exporter (include drafts, target node version, etc.)
    options: { type: 'jsonb' },

    status: {
      type: 'enum',
      enumName: 'web_export_job_status_enum',
      enum: ['queued', 'running', 'completed', 'failed', 'cancelled'],
      default: 'queued'
    },

    progress: { type: 'integer', default: 0 },

    // Where the artifact lives. Filesystem path during build, signed URL when complete.
    artifactPath: { type: 'string', length: 1000 },
    artifactUrl: { type: 'string', length: 1000 },
    artifactSizeBytes: { type: 'integer' },

    // Counters that the exporter emits as it walks the project
    pageCount: { type: 'integer', default: 0 },
    componentCount: { type: 'integer', default: 0 },
    assetCount: { type: 'integer', default: 0 },

    log: { type: 'text' },
    error: { type: 'text' },

    queueJobRunId: { type: 'string', length: 200 },

    startedAt: { type: 'timestamptz' },
    finishedAt: { type: 'timestamptz' },

    projectId: {
      type: 'uuid',
      required: true,
      reference: { table: 'web_projects', field: 'id', onDelete: 'CASCADE' }
    },

    userId: {
      type: 'uuid',
      reference: { table: 'users', field: 'id', onDelete: 'SET NULL' }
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
    user: { type: 'belongsTo', model: 'User', foreignKey: 'userId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['projectId'] },
    { columns: ['status'] },
    { columns: ['createdAt'] }
  ]
}
