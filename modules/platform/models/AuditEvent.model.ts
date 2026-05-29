import { BaseModel, Model } from '@buildlish/core'

/**
 * AuditEvent — high-level activity log scoped to the workspace.
 *
 * Distinct from the per-model audit trail in modules/base. This log
 * records control-plane intent ("Yahya deployed env 'prod' to v42",
 * "Sara revoked API key cli-7f3a", "Owner role transferred to Khalid")
 * — the kind of thing that should show up on the workspace's activity
 * feed and in compliance reports, without trawling the per-row audit.
 *
 * `subjectType` + `subjectId` polymorphic so we don't need a column per
 * entity kind. Append-only.
 */
@Model({
  tableName: 'platform_audit_events',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  acl: true,
})
export class AuditEvent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    workspaceId: {
      type: 'uuid', required: true,
      reference: { table: 'platform_workspaces', field: 'id', onDelete: 'CASCADE' },
    },
    environmentId: {
      type: 'uuid',
      reference: { table: 'platform_environments', field: 'id', onDelete: 'SET NULL' },
    },
    actorUserId: {
      type: 'uuid',
      reference: { table: 'users', field: 'id', onDelete: 'SET NULL' },
      help: 'Null when the actor is the system / orchestrator / webhook.',
    },
    actorApiKeyId: {
      type: 'uuid',
      reference: { table: 'platform_api_keys', field: 'id', onDelete: 'SET NULL' },
    },

    action: {
      type: 'string', required: true, length: 80,
      help: "Dot-namespaced verb. e.g. 'environment.deploy', 'member.invited', 'apikey.revoked', 'billing.plan_changed'.",
    },

    subjectType: { type: 'string', length: 80, help: "Model name of the affected entity, e.g. 'Environment', 'Deployment'." },
    subjectId:   { type: 'uuid' },

    summary: { type: 'string', length: 500, help: 'Human-readable one-line description shown in the activity feed.' },
    diff:    { type: 'jsonb', help: 'Optional structured before/after for changes.' },

    ip:        { type: 'string', length: 45 },
    userAgent: { type: 'string', length: 500 },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['workspaceId'] },
    { columns: ['environmentId'] },
    { columns: ['actorUserId'] },
    { columns: ['action'] },
    { columns: ['subjectType', 'subjectId'] },
    { columns: ['createdAt'] },
  ]
}
