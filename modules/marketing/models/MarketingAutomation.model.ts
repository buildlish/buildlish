import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_automations',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false
})
export class MarketingAutomation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100, unique: true },
    description: { type: 'text' },
    triggerType: {
      type: 'enum',
      enumName: 'marketing_automation_trigger_type_enum',
      enum: ['event', 'schedule', 'date_field', 'manual', 'api'],
      required: true
    },
    triggerConfig: { type: 'jsonb' },
    nodes: { type: 'jsonb', required: true },
    edges: { type: 'jsonb', required: true },
    audienceId: { type: 'uuid', ref: 'marketing_audiences', onDelete: 'SET NULL' },
    domain: { type: 'jsonb' },
    status: {
      type: 'enum',
      enumName: 'marketing_automation_status_enum',
      enum: ['draft', 'active', 'paused', 'archived'],
      default: 'draft',
      required: true
    },
    totalEnrolled: { type: 'integer', default: 0 },
    totalCompleted: { type: 'integer', default: 0 },
    totalActive: { type: 'integer', default: 0 },
    allowReEntry: { type: 'boolean', default: false },
    maxEnrollments: { type: 'integer' },
    quietHoursStart: { type: 'string', length: 5 },
    quietHoursEnd: { type: 'string', length: 5 },
    timezone: { type: 'string', length: 50, default: 'UTC' },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    settings: { type: 'jsonb' },
    metadata: { type: 'jsonb' },
  }

  static workflow = {
    field: 'status',
    transitions: [
      { from: 'draft', to: 'active' },
      { from: 'active', to: 'paused' },
      { from: 'paused', to: 'active' },
      { from: 'paused', to: 'archived' },
      { from: 'active', to: 'archived' },
    ],
  }

  static actions = {
    activate: {
      label: 'Activate',
      method: 'activate',
      multi: false,
    },
    pause: {
      label: 'Pause',
      method: 'pause',
      multi: false,
    },
    archive: {
      label: 'Archive',
      method: 'archive',
      confirm: 'Archive this automation? Active enrollments will be exited.',
      multi: false,
    },
  }

  static async activate(ids: string[]): Promise<{ message: string }> {
    return { message: 'Automation activated' }
  }

  static async pause(ids: string[]): Promise<{ message: string }> {
    return { message: 'Automation paused' }
  }

  static async archive(ids: string[]): Promise<{ message: string }> {
    return { message: 'Automation archived' }
  }
}
