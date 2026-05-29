import { BaseModel, Model } from '@buildlish/core'

/**
 * ApprovalPolicy — the *programmable* rule that decides "this document
 * needs approvers X then Y when condition Z". One policy can target many
 * document kinds via `appliesToModels`; the matcher predicate is a
 * declarative JSON DSL — no code change to add a new policy.
 *
 * Better than NetSuite SuiteFlow / SAP workflow:
 *   - Declarative match predicate + step graph (jsonb), readable in the
 *     form view. No code editor required.
 *   - Levels can be `sequential`, `parallel_all`, `parallel_any`, or
 *     `conditional` (different next-step per outcome).
 *   - Built-in delegation table + auto-escalation timer per step.
 *   - Policy versioning: edits create a new version; in-flight runs
 *     stay on their snapshot.
 */
@Model({
  tableName: 'acc_approval_policies',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ApprovalPolicy extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // ─── Scope ──────────────────────────────────────────────────────
    appliesToModels: { type: 'jsonb', required: true },                           // ['acc_invoices','acc_journal_entries','acc_payments','acc_budgets',…]

    // Match predicate — declarative; engine compares document fields against this
    matchPredicate: { type: 'jsonb' },
    /**
     * { mode: 'all' | 'any',
     *   clauses: [
     *     { field: 'totalAmount', op: '>=', value: 50000 },
     *     { field: 'documentType', op: 'in', value: ['vendor_bill'] },
     *     { field: 'departmentId', op: 'in', value: ['…','…'] },
     *     { field: 'partnerId.isNew', op: '=', value: true },
     *     { field: 'currencyCode', op: '!=', value: 'companyCurrencyCode' }
     *   ] }
     */

    triggerEvent: {
      type: 'enum',
      enumName: 'acc_approval_trigger_event_enum',
      enum: ['on_submit', 'on_post_request', 'on_send_request', 'on_payment_request', 'on_amount_change', 'on_dimension_change', 'manual'],
      required: true,
      default: 'on_submit',
    },

    // ─── Workflow shape ────────────────────────────────────────────
    flowKind: {
      type: 'enum',
      enumName: 'acc_approval_flow_kind_enum',
      enum: ['sequential', 'parallel_all', 'parallel_any', 'conditional', 'tiered_by_amount'],
      required: true,
      default: 'sequential',
    },

    // The step graph — a list of nodes the engine walks. Each step
    // refers to a resolver (role, user list, manager-of-requester,
    // department-head, business-rule).
    steps: { type: 'jsonb', required: true },
    /**
     * [
     *   { id:'s1', resolver:'role', roleCode:'finance_manager', condition:null, slaHours:24, escalateToRoleCode:'cfo' },
     *   { id:'s2', resolver:'amount_tier',
     *     tiers:[{ max:10000, roleCode:'team_lead' },{ max:100000, roleCode:'finance_manager' },{ max:null, roleCode:'cfo' }] },
     *   { id:'s3', resolver:'parallel_all',
     *     branches:[{ resolver:'role', roleCode:'legal' },{ resolver:'role', roleCode:'security' }] }
     * ]
     */

    // ─── Behaviours ────────────────────────────────────────────────
    requireComment: { type: 'boolean', default: false },
    requireComment2fa: { type: 'boolean', default: false },                      // step-up auth on approve
    autoApproveIfSelfSubmitter: { type: 'boolean', default: false },
    rejectStopsFlow: { type: 'boolean', default: true },
    allowRecallByRequester: { type: 'boolean', default: true },
    allowReassignment: { type: 'boolean', default: true },
    allowDelegation: { type: 'boolean', default: true },

    // ─── Escalation defaults (per-step can override) ───────────────
    defaultStepSlaHours: { type: 'integer' },
    defaultEscalateToRoleCode: { type: 'string', length: 60 },
    defaultEscalateToUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },

    // ─── Outcome ───────────────────────────────────────────────────
    onApproveAction: {
      type: 'enum',
      enumName: 'acc_approval_on_approve_action_enum',
      enum: ['mark_approved', 'auto_post', 'auto_send', 'auto_pay', 'release_hold', 'custom_event'],
      default: 'mark_approved',
    },
    onApproveEvent: { type: 'string', length: 200 },                              // eventBus topic to emit
    onRejectAction: {
      type: 'enum',
      enumName: 'acc_approval_on_reject_action_enum',
      enum: ['return_to_draft', 'mark_rejected', 'cancel', 'custom_event'],
      default: 'return_to_draft',
    },
    onRejectEvent: { type: 'string', length: 200 },

    // ─── Versioning ────────────────────────────────────────────────
    version: { type: 'integer', default: 1 },
    parentPolicyId: { type: 'uuid', reference: { table: 'acc_approval_policies', field: 'id', onDelete: 'SET NULL' } },
    isActive: { type: 'boolean', default: true, required: true },
    effectiveFrom: { type: 'date' },
    effectiveTo: { type: 'date' },
    priority: { type: 'integer', default: 100 },                                  // lower wins when multiple match

    // ─── Telemetry ─────────────────────────────────────────────────
    runsStarted: { type: 'integer', default: 0 },
    runsApproved: { type: 'integer', default: 0 },
    runsRejected: { type: 'integer', default: 0 },
    avgCycleHours: { type: 'decimal', precision: 9, scale: 2 },

    ownerUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    customFields: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['isActive', 'priority'] },
    { columns: ['triggerEvent'] },
    { columns: ['parentPolicyId'] },
  ]
}
