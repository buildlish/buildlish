import { BaseModel, Model } from '@buildlish/core'

/**
 * CloseTask — one instance of a CloseTaskTemplate inside a CloseRun.
 * Owns its own assignment, evidence, and completion state.
 */
@Model({
  tableName: 'acc_close_tasks',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CloseTask extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    runId: { type: 'uuid', required: true, reference: { table: 'acc_close_runs', field: 'id', onDelete: 'CASCADE' } },
    templateId: { type: 'uuid', reference: { table: 'acc_close_task_templates', field: 'id', onDelete: 'SET NULL' } },
    sequence: { type: 'integer', default: 100 },

    code: { type: 'string', length: 60 },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    category: {
      type: 'enum',
      enumName: 'acc_close_task_category_enum',
      enum: ['reconciliation', 'accruals', 'depreciation', 'fx_revaluation', 'tax', 'reporting', 'review', 'sign_off', 'system_check', 'data_sync', 'consolidation'],
      required: true,
      default: 'reconciliation',
    },

    // ─── Assignment ─────────────────────────────────────────────────
    assigneeUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    reviewerUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    dueAt: { type: 'datetime' },

    // ─── Lifecycle ──────────────────────────────────────────────────
    state: {
      type: 'enum',
      enumName: 'acc_close_task_state_enum',
      enum: ['pending', 'in_progress', 'awaiting_evidence', 'awaiting_review', 'completed', 'skipped', 'failed', 'blocked', 'overdue'],
      required: true,
      default: 'pending',
    },
    startedAt: { type: 'datetime' },
    completedAt: { type: 'datetime' },
    completedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    reviewedAt: { type: 'datetime' },
    reviewedByUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── Gating ─────────────────────────────────────────────────────
    isBlocking: { type: 'boolean', default: false },
    requiresEvidence: { type: 'boolean', default: false },
    requiresApproval: { type: 'boolean', default: false },
    dependsOnTaskIds: { type: 'jsonb' },                                         // [task ids that must complete first]

    // ─── Automation ─────────────────────────────────────────────────
    automationKind: {
      type: 'enum',
      enumName: 'acc_close_task_automation_enum',
      enum: ['manual', 'auto_check', 'auto_run', 'mcp_agent', 'cron_trigger'],
      default: 'manual',
    },
    automationHandler: { type: 'string', length: 200 },
    automationLastRunAt: { type: 'datetime' },
    automationLastResult: { type: 'jsonb' },

    // ─── Evidence ───────────────────────────────────────────────────
    evidenceLinks: { type: 'jsonb' },                                            // [{kind, url, hash, addedAt}]
    relatedModel: { type: 'string', length: 100 },                               // e.g. 'acc_match_runs'
    relatedRecordIds: { type: 'jsonb' },                                         // [ids]

    notes: { type: 'text' },
  }

  static indexes = [
    { columns: ['runId', 'sequence'] },
    { columns: ['state'] },
    { columns: ['assigneeUserId', 'state'] },
    { columns: ['dueAt'] },
    { columns: ['category'] },
  ]
}
