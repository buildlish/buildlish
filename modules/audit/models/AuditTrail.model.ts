import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'audit_trails',
  timestamps: true,
  softDelete: false,
  audit: false,      // Don't audit the audit table!
  multiTenant: false,
  acl: false
})
export class AuditTrail extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // What was changed
    model: { type: 'string', required: true, length: 100 },
    recordId: { type: 'string', required: true, length: 100 },
    recordName: { type: 'string', length: 300 },

    // What happened
    action: {
      type: 'enum',
      enumName: 'audit_action_enum',
      enum: ['create', 'update', 'delete', 'workflow'],
      required: true
    },

    // Field-level changes: [{field, fieldLabel, old, new, type}]
    changes: { type: 'jsonb' },

    // Who did it
    userId: { type: 'uuid' },
    userName: { type: 'string', length: 200 },

    // Context
    module: { type: 'string', length: 100 },
    tenantId: { type: 'uuid' },
    ipAddress: { type: 'string', length: 45 },
    metadata: { type: 'jsonb' },

    // When
    timestamp: { type: 'datetime', required: true },
  }

  static indexes = [
    { columns: ['model', 'recordId'], name: 'idx_audit_trail_record' },
    { columns: ['userId'] },
    { columns: ['timestamp'] },
    { columns: ['action'] },
    { columns: ['module'] },
  ]
}
