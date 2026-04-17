import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'monitor_checks',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false
})
export class MonitorCheck extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    siteId: { type: 'uuid', ref: 'monitor_sites', required: true, onDelete: 'CASCADE' },
    status: {
      type: 'enum',
      enumName: 'monitor_check_status_enum',
      enum: ['up', 'down', 'timeout', 'error'],
      required: true
    },
    statusCode: { type: 'integer' },
    responseTime: { type: 'integer' },
    dnsTime: { type: 'integer' },
    tcpTime: { type: 'integer' },
    tlsTime: { type: 'integer' },
    ttfb: { type: 'integer' },
    downloadTime: { type: 'integer' },
    region: { type: 'string', length: 50 },
    errorMessage: { type: 'text' },
    headers: { type: 'jsonb' },
    sslValid: { type: 'boolean' },
    sslExpiresAt: { type: 'timestamptz' },
    checkedAt: { type: 'timestamptz', required: true, default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['siteId', 'checkedAt'] },
    { columns: ['siteId', 'status'] },
    { columns: ['checkedAt'] },
    { columns: ['status'] },
  ]
}
