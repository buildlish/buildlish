import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'monitor_keywords',
  timestamps: true,
  softDelete: true,
  audit: false,
  multiTenant: true,
  acl: false
})
export class MonitorKeyword extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    siteId: { type: 'uuid', ref: 'monitor_sites', required: true, onDelete: 'CASCADE' },
    keyword: { type: 'string', required: true, length: 300 },
    searchEngine: {
      type: 'enum',
      enumName: 'monitor_keyword_search_engine_enum',
      enum: ['google', 'bing', 'yahoo'],
      default: 'google'
    },
    country: { type: 'string', length: 2, default: 'us' },
    language: { type: 'string', length: 5, default: 'en' },
    device: {
      type: 'enum',
      enumName: 'monitor_keyword_device_enum',
      enum: ['desktop', 'mobile', 'tablet'],
      default: 'desktop'
    },
    currentRank: { type: 'integer' },
    previousRank: { type: 'integer' },
    bestRank: { type: 'integer' },
    rankChange: { type: 'integer' },
    rankingUrl: { type: 'text' },
    searchVolume: { type: 'integer' },
    difficulty: { type: 'integer' },
    cpcValue: { type: 'decimal', precision: 10, scale: 2 },
    serpFeatures: { type: 'jsonb' },
    rankHistory: { type: 'jsonb' },
    lastCheckedAt: { type: 'timestamptz' },
    category: { type: 'string' },
    tags: { type: 'jsonb' },
    tracked: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['siteId', 'keyword'] },
    { columns: ['siteId', 'currentRank'] },
    { columns: ['keyword'] },
    { columns: ['tracked'] },
    { columns: ['category'] },
  ]
}
