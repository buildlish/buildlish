import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'monitor_competitors',
  timestamps: true,
  softDelete: true,
  audit: false,
  multiTenant: true,
  acl: false
})
export class MonitorCompetitor extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    siteId: { type: 'uuid', ref: 'monitor_sites', required: true, onDelete: 'CASCADE' },
    name: { type: 'string', required: true },
    domain: { type: 'string', required: true },
    url: { type: 'url' },
    domainAuthority: { type: 'integer' },
    organicTraffic: { type: 'integer' },
    organicKeywords: { type: 'integer' },
    backlinkCount: { type: 'integer' },
    sharedKeywords: { type: 'integer', default: 0 },
    keywordGap: { type: 'jsonb' },
    lighthousePerformance: { type: 'integer' },
    lighthouseSeo: { type: 'integer' },
    metricsHistory: { type: 'jsonb' },
    lastCheckedAt: { type: 'timestamptz' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['siteId', 'domain'] },
    { columns: ['siteId'] },
    { columns: ['domain'] },
  ]
}
