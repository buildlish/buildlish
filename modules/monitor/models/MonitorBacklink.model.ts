import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'monitor_backlinks',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false
})
export class MonitorBacklink extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    siteId: { type: 'uuid', ref: 'monitor_sites', required: true, onDelete: 'CASCADE' },
    sourceUrl: { type: 'text', required: true },
    sourceDomain: { type: 'string' },
    targetUrl: { type: 'text', required: true },
    targetPath: { type: 'string' },
    anchorText: { type: 'text' },
    rel: {
      type: 'enum',
      enumName: 'monitor_backlink_rel_enum',
      enum: ['follow', 'nofollow', 'ugc', 'sponsored'],
      default: 'follow'
    },
    linkType: {
      type: 'enum',
      enumName: 'monitor_backlink_link_type_enum',
      enum: ['text', 'image', 'redirect', 'frame'],
      default: 'text'
    },
    domainAuthority: { type: 'integer' },
    pageAuthority: { type: 'integer' },
    spamScore: { type: 'integer' },
    status: {
      type: 'enum',
      enumName: 'monitor_backlink_status_enum',
      enum: ['active', 'lost', 'broken', 'new'],
      default: 'active'
    },
    firstSeenAt: { type: 'timestamptz' },
    lastSeenAt: { type: 'timestamptz' },
    lostAt: { type: 'timestamptz' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['siteId', 'sourceDomain'] },
    { columns: ['siteId', 'status'] },
    { columns: ['sourceDomain'] },
    { columns: ['status'] },
    { columns: ['domainAuthority'] },
  ]
}
