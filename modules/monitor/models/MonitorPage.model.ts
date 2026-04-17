import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'monitor_pages',
  timestamps: true,
  softDelete: true,
  audit: false,
  multiTenant: true,
  acl: false
})
export class MonitorPage extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    siteId: { type: 'uuid', ref: 'monitor_sites', required: true, onDelete: 'CASCADE' },
    url: { type: 'text', required: true },
    path: { type: 'string' },
    title: { type: 'string' },
    metaDescription: { type: 'text' },
    metaKeywords: { type: 'text' },
    canonicalUrl: { type: 'text' },
    seoScore: { type: 'integer' },
    headingStructure: { type: 'jsonb' },
    imageAudit: { type: 'jsonb' },
    linkAudit: { type: 'jsonb' },
    schemaMarkup: { type: 'jsonb' },
    pageSize: { type: 'integer' },
    loadTime: { type: 'integer' },
    requestCount: { type: 'integer' },
    lcp: { type: 'decimal', precision: 10, scale: 2 },
    fid: { type: 'decimal', precision: 10, scale: 2 },
    cls: { type: 'decimal', precision: 8, scale: 4 },
    ttfb: { type: 'decimal', precision: 10, scale: 2 },
    inp: { type: 'decimal', precision: 10, scale: 2 },
    statusCode: { type: 'integer' },
    indexable: { type: 'boolean', default: true },
    robotsDirective: { type: 'string' },
    issues: { type: 'jsonb' },
    issueCount: { type: 'integer', default: 0 },
    lastAuditedAt: { type: 'timestamptz' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['siteId', 'path'] },
    { columns: ['siteId', 'seoScore'] },
    { columns: ['siteId'] },
    { columns: ['url'] },
    { columns: ['issueCount'] },
  ]
}
