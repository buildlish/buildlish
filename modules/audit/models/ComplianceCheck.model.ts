import { BaseModel, Model } from '@buildlish/core'
import type { WorkflowDefinition } from '@buildlish/core'

@Model({
  tableName: 'compliance_checks',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class ComplianceCheck extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // Check type: data_integrity, access_review, retention, policy_violation
    checkType: {
      type: 'enum',
      enumName: 'compliance_check_type_enum',
      enum: ['data_integrity', 'access_review', 'retention', 'policy_violation', 'custom'],
      required: true,
    },

    // Status
    status: {
      type: 'enum',
      enumName: 'compliance_check_status_enum',
      enum: ['pending', 'running', 'passed', 'failed', 'warning'],
      default: 'pending',
    },

    // The query or rule to check (JSON definition)
    // { model: 'users', condition: 'lastLogin < 90days', action: 'flag' }
    rule: { type: 'jsonb', required: true },

    // Results from the last run
    lastRunAt: { type: 'timestamptz' },
    lastResult: { type: 'jsonb' },
    recordsChecked: { type: 'integer', default: 0 },
    issuesFound: { type: 'integer', default: 0 },

    // Schedule (cron expression, e.g., '0 0 * * *' for daily)
    schedule: { type: 'string', length: 50 },

    // Severity: info, warning, critical
    severity: {
      type: 'enum',
      enumName: 'compliance_severity_enum',
      enum: ['info', 'warning', 'critical'],
      default: 'warning',
    },

    // Linked policy
    policyId: {
      type: 'uuid',
      reference: { table: 'audit_policies', field: 'id', onDelete: 'SET NULL' },
    },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static workflow: WorkflowDefinition = {
    field: 'status',
    states: {
      pending:  { label: 'Pending',  sequence: 1, color: '#6366f1' },
      running:  { label: 'Running',  sequence: 2, color: '#f59e0b' },
      passed:   { label: 'Passed',   sequence: 3, color: '#22c55e' },
      failed:   { label: 'Failed',   sequence: 4, color: '#ef4444' },
      warning:  { label: 'Warning',  sequence: 5, color: '#f97316' },
    },
    transitions: [
      { from: 'pending', to: 'running', label: 'Run Check' },
      { from: 'running', to: 'passed', label: 'Pass' },
      { from: 'running', to: 'failed', label: 'Fail' },
      { from: 'running', to: 'warning', label: 'Warning' },
      { from: ['passed', 'failed', 'warning'], to: 'pending', label: 'Reset' },
    ],
  }

  static indexes = [
    { columns: ['checkType'] },
    { columns: ['status'] },
    { columns: ['policyId'] },
    { columns: ['isActive'] },
  ]
}
