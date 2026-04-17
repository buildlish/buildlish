import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_automation_enrollments',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true,
  acl: false
})
export class MarketingAutomationEnrollment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    automationId: { type: 'uuid', ref: 'marketing_automations', required: true, onDelete: 'CASCADE' },
    contactModel: { type: 'string', length: 100, default: 'users' },
    contactId: { type: 'uuid', required: true },
    email: { type: 'string', length: 255 },
    currentNodeId: { type: 'string', length: 100 },
    status: {
      type: 'enum',
      enumName: 'marketing_automation_enrollment_status_enum',
      enum: ['active', 'waiting', 'completed', 'exited', 'error'],
      default: 'active',
      required: true
    },
    enrolledAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    completedAt: { type: 'timestamptz' },
    nextActionAt: { type: 'timestamptz' },
    errorMessage: { type: 'text' },
    stateData: { type: 'jsonb' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['automationId', 'contactId'] },
    { columns: ['automationId', 'status'] },
    { columns: ['nextActionAt'] },
    { columns: ['status'] },
  ]
}
