import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'monitor_sites',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false
})
export class MonitorSite extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true },
    url: { type: 'url', required: true },
    domain: { type: 'string', required: true },
    description: { type: 'text' },
    checkInterval: { type: 'integer', default: 300 },
    timeout: { type: 'integer', default: 30000 },
    sslEnabled: { type: 'boolean', default: true },
    sslExpiresAt: { type: 'timestamptz' },
    sslIssuer: { type: 'string' },
    sslDaysUntilExpiry: { type: 'integer' },
    status: {
      type: 'enum',
      enumName: 'monitor_site_status_enum',
      enum: ['up', 'down', 'degraded', 'unknown', 'paused'],
      default: 'unknown'
    },
    lastCheckedAt: { type: 'timestamptz' },
    lastResponseTime: { type: 'integer' },
    lastStatusCode: { type: 'integer' },
    lastError: { type: 'text' },
    uptimePercent30d: { type: 'decimal', precision: 6, scale: 3, default: 0 },
    avgResponseTime30d: { type: 'integer', default: 0 },
    lcp: { type: 'decimal', precision: 10, scale: 2 },
    fid: { type: 'decimal', precision: 10, scale: 2 },
    cls: { type: 'decimal', precision: 8, scale: 4 },
    ttfb: { type: 'decimal', precision: 10, scale: 2 },
    inp: { type: 'decimal', precision: 10, scale: 2 },
    lighthousePerformance: { type: 'integer' },
    lighthouseSeo: { type: 'integer' },
    lighthouseAccessibility: { type: 'integer' },
    lighthouseBestPractices: { type: 'integer' },
    lighthouseLastRunAt: { type: 'timestamptz' },
    alertEnabled: { type: 'boolean', default: true },
    alertChannels: { type: 'jsonb' },
    alertEmails: { type: 'jsonb' },
    alertThresholds: { type: 'jsonb' },
    ownerId: { type: 'uuid', ref: 'users', onDelete: 'SET NULL' },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    tags: { type: 'jsonb' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['domain'] },
    { columns: ['status'] },
    { columns: ['url'] },
    { columns: ['ownerId'] },
    { columns: ['companyId'] },
  ]

  static relations = {
    owner: { type: 'belongsTo', model: 'User', foreignKey: 'ownerId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    checks: { type: 'hasMany', model: 'MonitorCheck', foreignKey: 'siteId' },
    pages: { type: 'hasMany', model: 'MonitorPage', foreignKey: 'siteId' },
    keywords: { type: 'hasMany', model: 'MonitorKeyword', foreignKey: 'siteId' },
    incidents: { type: 'hasMany', model: 'MonitorIncident', foreignKey: 'siteId' },
  }

  static actions = {
    check_now: {
      label: 'Check Now',
      method: 'check_now',
      multi: false,
    },
    run_lighthouse: {
      label: 'Run Lighthouse',
      method: 'run_lighthouse',
      multi: false,
    },
    run_seo_audit: {
      label: 'Run SEO Audit',
      method: 'run_seo_audit',
      multi: false,
    },
    pause_monitoring: {
      label: 'Pause Monitoring',
      method: 'pause_monitoring',
      multi: false,
    },
    resume_monitoring: {
      label: 'Resume Monitoring',
      method: 'resume_monitoring',
      multi: false,
    },
  }

  static async check_now(ids: string[]): Promise<{ message: string }> {
    return { message: 'Check initiated' }
  }

  static async run_lighthouse(ids: string[]): Promise<{ message: string }> {
    return { message: 'Lighthouse audit started' }
  }

  static async run_seo_audit(ids: string[]): Promise<{ message: string }> {
    return { message: 'SEO audit started' }
  }

  static async pause_monitoring(ids: string[]): Promise<{ message: string }> {
    return { message: 'Monitoring paused' }
  }

  static async resume_monitoring(ids: string[]): Promise<{ message: string }> {
    return { message: 'Monitoring resumed' }
  }
}
