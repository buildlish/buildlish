import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'monitor_incidents',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: false
})
export class MonitorIncident extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    siteId: { type: 'uuid', ref: 'monitor_sites', required: true, onDelete: 'CASCADE' },
    title: { type: 'string' },
    status: {
      type: 'enum',
      enumName: 'monitor_incident_status_enum',
      enum: ['investigating', 'identified', 'monitoring', 'resolved'],
      default: 'investigating'
    },
    severity: {
      type: 'enum',
      enumName: 'monitor_incident_severity_enum',
      enum: ['minor', 'major', 'critical'],
      default: 'major'
    },
    cause: { type: 'text' },
    startedAt: { type: 'timestamptz', required: true },
    resolvedAt: { type: 'timestamptz' },
    duration: { type: 'integer' },
    firstCheckId: { type: 'uuid', ref: 'monitor_checks', onDelete: 'SET NULL' },
    notified: { type: 'boolean', default: false },
    notifiedAt: { type: 'timestamptz' },
    acknowledgedById: { type: 'uuid', ref: 'users', onDelete: 'SET NULL' },
    acknowledgedAt: { type: 'timestamptz' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['siteId', 'status'] },
    { columns: ['siteId', 'startedAt'] },
    { columns: ['status'] },
    { columns: ['startedAt'] },
  ]

  static workflow = {
    field: 'status',
    transitions: [
      { from: 'investigating', to: 'identified' },
      { from: 'identified', to: 'monitoring' },
      { from: 'monitoring', to: 'resolved' },
    ],
  }

  static actions = {
    acknowledge: {
      label: 'Acknowledge',
      method: 'acknowledge',
      multi: false,
    },
    resolve: {
      label: 'Resolve',
      method: 'resolve',
      multi: false,
    },
  }

  static async acknowledge(ids: string[]): Promise<{ message: string }> {
    return { message: 'Incident acknowledged' }
  }

  static async resolve(ids: string[]): Promise<{ message: string }> {
    return { message: 'Incident resolved' }
  }
}
