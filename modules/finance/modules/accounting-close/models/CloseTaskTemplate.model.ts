import { BaseModel, Model } from '@buildlish/core'

/**
 * CloseTaskTemplate — reusable task definition cloned into each CloseRun.
 * E.g. "Reconcile bank accounts", "Post depreciation", "FX revaluation",
 * "Approve aged AR write-offs". Org defines once; every close instance
 * gets a copy.
 */
@Model({
  tableName: 'acc_close_task_templates',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class CloseTaskTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    instructions: { type: 'text' },

    category: {
      type: 'enum',
      enumName: 'acc_close_task_category_enum',
      enum: ['reconciliation', 'accruals', 'depreciation', 'fx_revaluation', 'tax', 'reporting', 'review', 'sign_off', 'system_check', 'data_sync', 'consolidation'],
      required: true,
      default: 'reconciliation',
    },
    sequence: { type: 'integer', default: 100 },

    // ─── Cadence ────────────────────────────────────────────────────
    frequency: {
      type: 'enum',
      enumName: 'acc_close_task_frequency_enum',
      enum: ['monthly', 'quarterly', 'semiannual', 'annual', 'on_demand'],
      required: true,
      default: 'monthly',
    },
    dueOffsetDays: { type: 'integer', default: 5 },                             // days after period end

    // ─── Assignment defaults ───────────────────────────────────────
    defaultAssigneeUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    defaultAssigneeRoleId: { type: 'uuid', reference: { table: 'acl_roles', field: 'id', onDelete: 'SET NULL' } },
    defaultReviewerUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── Gating ─────────────────────────────────────────────────────
    isBlocking: { type: 'boolean', default: false },                            // stops close from advancing
    requiresEvidence: { type: 'boolean', default: false },
    requiresApproval: { type: 'boolean', default: false },

    // ─── Automation ─────────────────────────────────────────────────
    automationKind: {
      type: 'enum',
      enumName: 'acc_close_task_automation_enum',
      enum: ['manual', 'auto_check', 'auto_run', 'mcp_agent', 'cron_trigger'],
      default: 'manual',
    },
    automationHandler: { type: 'string', length: 200 },                          // code path / agent id
    automationConfig: { type: 'jsonb' },

    dependsOnTemplateIds: { type: 'jsonb' },                                     // [other template ids that must complete first]

    isActive: { type: 'boolean', default: true, required: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['category', 'sequence'] },
    { columns: ['frequency'] },
    { columns: ['isActive'] },
  ]
}
