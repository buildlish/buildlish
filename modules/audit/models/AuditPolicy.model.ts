import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'audit_policies',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class AuditPolicy extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, unique: true, length: 50 },
    description: { type: 'text' },

    // Which model(s) this policy applies to (comma-separated or '*' for all)
    targetModels: { type: 'text', required: true },

    // Which actions to audit
    auditCreate: { type: 'boolean', default: true },
    auditUpdate: { type: 'boolean', default: true },
    auditDelete: { type: 'boolean', default: true },
    auditWorkflow: { type: 'boolean', default: true },
    auditRead: { type: 'boolean', default: false },

    // Retention period in days (0 = forever)
    retentionDays: { type: 'integer', default: 0 },

    // Fields to always include in audit (JSON array of field names)
    sensitiveFields: { type: 'jsonb' },

    // Fields to mask in audit logs (e.g., password, ssn)
    maskedFields: { type: 'jsonb' },

    // Notification settings
    notifyOnDelete: { type: 'boolean', default: false },
    notifyOnBulkChange: { type: 'boolean', default: false },
    notifyEmail: { type: 'email' },

    isActive: { type: 'boolean', default: true },
    sequence: { type: 'integer', default: 10 },

    metadata: { type: 'jsonb' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['isActive'] },
  ]
}
