import { BaseModel, Model } from '@buildlish/core'

/**
 * AccCopilotAutoApplyPolicy — declarative gate that decides whether an
 * AI proposal above its confidence threshold is applied without a
 * human. Scoped by book / action / dimension / amount window / vendor
 * / user pool. Evaluated on top of the `AccCopilotAction`'s default
 * threshold; any matching policy that says "require human" wins over
 * one that says "auto".
 *
 * Optionally references an `ai_policies` row for the platform-level
 * reactive-automation config (rate limits, budgets, allow-lists).
 */
@Model({
  tableName: 'acc_copilot_auto_apply_policies',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Per-book / per-action / per-dimension gate for auto-applying high-confidence AI accounting proposals without human review.',
    module: 'accounting-copilot',
    nameField: 'name',
    summaryFields: ['code', 'actionCode', 'mode', 'confidenceThreshold', 'maxAmountPerAction', 'isActive'],
  },
})
export class AccCopilotAutoApplyPolicy extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 100, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    /** Scope — omit any to apply globally within that dimension. */
    actionCode: { type: 'string', length: 100, help: 'Matches AccCopilotAction.code. Omit = all actions.' },
    actionKind: { type: 'string', length: 100 },
    domainArea: { type: 'string', length: 100 },
    bookId: { type: 'uuid', reference: { table: 'acc_books', field: 'id', onDelete: 'CASCADE' } },
    companyId: { type: 'uuid', reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    costCenterId: { type: 'uuid', reference: { table: 'acc_cost_centers', field: 'id', onDelete: 'SET NULL' } },
    projectId: { type: 'uuid', reference: { table: 'projects', field: 'id', onDelete: 'SET NULL' } },
    accountId: { type: 'uuid', reference: { table: 'acc_accounts', field: 'id', onDelete: 'SET NULL' } },
    vendorContactId: { type: 'uuid', reference: { table: 'contacts', field: 'id', onDelete: 'SET NULL' } },
    userScopeIdsJson: { type: 'jsonb', help: 'Optional whitelist of user ids this policy applies to (e.g. junior accountants).' },

    /** The gate. */
    mode: {
      type: 'enum',
      enumName: 'acc_copilot_auto_apply_policy_mode_enum',
      enum: ['always_require_human', 'auto_apply_if_confident', 'auto_apply_dry_run', 'auto_apply_shadow_mode', 'disabled'],
      required: true,
      default: 'auto_apply_if_confident',
    },
    /** Override the action's default threshold. Suggestion must be >= this to auto-apply. */
    confidenceThreshold: { type: 'decimal', precision: 4, scale: 3, help: '0..1; null = use action default.' },

    /** Value guards. Any breach forces human review. */
    maxAmountPerAction: { type: 'decimal', precision: 18, scale: 4 },
    maxAmountPerAccountingPeriod: { type: 'decimal', precision: 18, scale: 4 },
    maxAmountPerDay: { type: 'decimal', precision: 18, scale: 4 },
    currencyCode: { type: 'string', length: 3 },

    /** Rate guards. Any breach forces human review of subsequent proposals. */
    maxActionsPerHour: { type: 'integer' },
    maxActionsPerDay: { type: 'integer' },

    /**
     * Structural guards — expressed as data. Any evaluating false
     * forces human review even if confidence is high. Simple keyword
     * clauses; extend via `conditionExpression` for anything richer.
     */
    requireVendorExists: { type: 'boolean', default: false },
    requirePriorSimilarApproval: { type: 'boolean', default: false, help: 'Only auto-apply if there is already ≥1 accepted ai_suggestion with matching signature.' },
    requireMinPriorSimilarApprovals: { type: 'integer' },
    requireVendorNotOnHold: { type: 'boolean', default: false },
    requireBudgetHasHeadroom: { type: 'boolean', default: false },
    requirePeriodOpen: { type: 'boolean', default: true },
    conditionExpression: { type: 'string', length: 1000 },

    /** Business hours guards. */
    onlyDuringBusinessHours: { type: 'boolean', default: false },
    businessHoursJson: { type: 'jsonb' },
    timezone: { type: 'string', length: 60 },

    /** Cooldown after any rejected suggestion for this scope. */
    cooldownAfterRejectionMinutes: { type: 'integer' },

    /** Notify these users on every auto-apply (Slack / email / in-app). */
    notifyUserIdsJson: { type: 'jsonb' },

    /** Optional link to the generic ai_policies row (rate limits, budgets, tool grants). */
    aiPolicyId: { type: 'uuid', reference: { table: 'ai_policies', field: 'id', onDelete: 'SET NULL' } },
    /** Optional link to ai_budgets — auto-apply respects the budget cap. */
    aiBudgetId: { type: 'uuid', reference: { table: 'ai_budgets', field: 'id', onDelete: 'SET NULL' } },

    validFrom: { type: 'datetime' },
    validTo: { type: 'datetime' },
    priority: { type: 'integer', default: 100, help: 'Higher priority wins on ties. Any matching require-human policy always wins over auto.' },
    timesEvaluatedLast30d: { type: 'integer', default: 0 },
    timesAutoAppliedLast30d: { type: 'integer', default: 0 },
    timesEscalatedLast30d: { type: 'integer', default: 0 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['actionCode', 'isActive', 'priority'] },
    { columns: ['bookId', 'isActive'] },
    { columns: ['companyId', 'isActive'] },
    { columns: ['domainArea', 'mode'] },
    { columns: ['aiPolicyId'] },
    { columns: ['aiBudgetId'] },
  ]
}
