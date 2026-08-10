import { BaseModel, Model } from '@buildlish/core'

/**
 * EsgReport — a periodic ESG disclosure for a framework + period. Holds
 * the pillar scores (E/S/G), a blended overall score and letter rating,
 * a narrative summary, and a publish workflow. Scores can be computed
 * from verified entries via the `generate` action.
 */
@Model({
  tableName: 'esg_reports',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false,
})
export class EsgReport extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true },
    frameworkId: { type: 'uuid', ref: 'esg_frameworks', onDelete: 'SET NULL' },
    period: { type: 'string', required: true },
    periodStart: { type: 'date' },
    periodEnd: { type: 'date' },
    status: {
      type: 'enum',
      enumName: 'esg_report_status_enum',
      enum: ['draft', 'in_review', 'published', 'archived'],
      default: 'draft',
    },
    environmentalScore: { type: 'decimal', precision: 5, scale: 2 },
    socialScore: { type: 'decimal', precision: 5, scale: 2 },
    governanceScore: { type: 'decimal', precision: 5, scale: 2 },
    overallScore: { type: 'decimal', precision: 5, scale: 2 },
    rating: { type: 'string' },
    summary: { type: 'text' },
    scopesCovered: { type: 'jsonb' },
    preparedById: { type: 'uuid', ref: 'users', onDelete: 'SET NULL' },
    approvedById: { type: 'uuid', ref: 'users', onDelete: 'SET NULL' },
    publishedAt: { type: 'timestamptz' },
    documentUrl: { type: 'url' },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['frameworkId'] },
    { columns: ['period'] },
    { columns: ['status'] },
    { columns: ['companyId'] },
  ]

  static relations = {
    framework: { type: 'belongsTo', model: 'EsgFramework', foreignKey: 'frameworkId' },
    preparedBy: { type: 'belongsTo', model: 'User', foreignKey: 'preparedById' },
    approvedBy: { type: 'belongsTo', model: 'User', foreignKey: 'approvedById' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
  }

  static actions = {
    publish: { label: 'Publish', method: 'publish', multi: true },
    archive: { label: 'Archive', method: 'archive', multi: true },
  }

  static async publish(ids: string[]): Promise<{ effect?: string; message: string }> {
    for (const id of ids) await this.update(id, { status: 'published', publishedAt: new Date().toISOString() })
    return { effect: 'rainbow_man', message: `${ids.length} report(s) published` }
  }

  static async archive(ids: string[]): Promise<{ message: string }> {
    for (const id of ids) await this.update(id, { status: 'archived' })
    return { message: `${ids.length} report(s) archived` }
  }
}
