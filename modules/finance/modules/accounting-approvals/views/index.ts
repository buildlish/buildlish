/** Approvals views. */
type FM = Record<string, any>
const MOD = 'accounting-approvals'
const auto = (id: string, model: string, f: FM, k?: string) => {
  const out: any[] = [
    { id: `${id}.list`, name: id, model, type: 'list', module: MOD, is_default: true,
      definition: { id: `${id}.list`, name: id, type: 'list', model, search: true, create: true, edit: true, delete: true, fields: f } },
    { id: `${id}.form`, name: id, model, type: 'form', module: MOD, is_default: true,
      definition: { id: `${id}.form`, name: id, type: 'form', model, edit: true, fields: f,
        layout: { tabs: [{ name: 'apr.tab.details', groups: [{ columns: 2, fields: Object.keys(f) }] }] } } },
  ]
  if (k) out.push({ id: `${id}.kanban`, name: id, model, type: 'kanban', module: MOD, is_default: false,
    definition: { id: `${id}.kanban`, name: id, type: 'kanban', model, groupBy: k, limit: 30, fields: f,
      card: { header: f.name ? 'name' : 'code', bodyFields: Object.keys(f).slice(1, 5) } } })
  return out
}

const policyFields: FM = {
  code: { type: 'string', string: 'apr.field.code' }, name: { type: 'string', string: 'apr.field.name' },
  description: { type: 'text', string: 'apr.field.description' },
  appliesToModels: { type: 'tags', string: 'apr.field.applies_to_models' },
  matchPredicate: { type: 'json', string: 'apr.field.match_predicate' },
  triggerEvent: { type: 'enum', string: 'apr.field.trigger_event' },
  flowKind: { type: 'enum', string: 'apr.field.flow_kind' },
  steps: { type: 'json', string: 'apr.field.steps' },
  requireComment: { type: 'boolean', string: 'apr.field.require_comment' },
  requireComment2fa: { type: 'boolean', string: 'apr.field.require_comment_2fa' },
  autoApproveIfSelfSubmitter: { type: 'boolean', string: 'apr.field.auto_approve_self' },
  rejectStopsFlow: { type: 'boolean', string: 'apr.field.reject_stops_flow' },
  allowRecallByRequester: { type: 'boolean', string: 'apr.field.allow_recall' },
  allowReassignment: { type: 'boolean', string: 'apr.field.allow_reassignment' },
  allowDelegation: { type: 'boolean', string: 'apr.field.allow_delegation' },
  defaultStepSlaHours: { type: 'integer', string: 'apr.field.default_sla_hours' },
  onApproveAction: { type: 'enum', string: 'apr.field.on_approve_action' },
  onApproveEvent: { type: 'string', string: 'apr.field.on_approve_event' },
  onRejectAction: { type: 'enum', string: 'apr.field.on_reject_action' },
  version: { type: 'integer', string: 'apr.field.version' },
  isActive: { type: 'boolean', string: 'apr.field.active' },
  effectiveFrom: { type: 'date', string: 'apr.field.effective_from' },
  effectiveTo: { type: 'date', string: 'apr.field.effective_to' },
  priority: { type: 'integer', string: 'apr.field.priority' },
  runsStarted: { type: 'integer', string: 'apr.field.runs_started', readonly: true },
  runsApproved: { type: 'integer', string: 'apr.field.runs_approved', readonly: true },
  runsRejected: { type: 'integer', string: 'apr.field.runs_rejected', readonly: true },
}

const runFields: FM = {
  code: { type: 'string', string: 'apr.field.code' },
  policyId: { type: 'many2one', string: 'apr.field.policy', reference: 'acc_approval_policies' },
  subjectModel: { type: 'string', string: 'apr.field.subject_model' },
  subjectRecordId: { type: 'string', string: 'apr.field.subject_record' },
  subjectCode: { type: 'string', string: 'apr.field.subject_code' },
  subjectLabel: { type: 'string', string: 'apr.field.subject_label' },
  subjectAmount: { type: 'decimal', string: 'apr.field.subject_amount' },
  subjectCurrencyCode: { type: 'string', string: 'apr.field.currency' },
  submittedByUserId: { type: 'many2one', string: 'apr.field.submitted_by', reference: 'users' },
  submittedAt: { type: 'datetime', string: 'apr.field.submitted_at' },
  state: { type: 'enum', string: 'apr.field.state' },
  finalOutcome: { type: 'enum', string: 'apr.field.final_outcome' },
  completedAt: { type: 'datetime', string: 'apr.field.completed_at' },
  expectedCloseAt: { type: 'datetime', string: 'apr.field.expected_close_at' },
  elapsedHours: { type: 'decimal', string: 'apr.field.elapsed_hours', readonly: true },
  requesterComment: { type: 'text', string: 'apr.field.requester_comment' },
}

const stepFields: FM = {
  runId: { type: 'many2one', string: 'apr.field.run', reference: 'acc_approval_runs' },
  sequence: { type: 'integer', string: 'apr.field.sequence' },
  stepKind: { type: 'enum', string: 'apr.field.step_kind' },
  title: { type: 'string', string: 'apr.field.title' },
  assignedRoleCode: { type: 'string', string: 'apr.field.assigned_role' },
  assignedFallbackUserId: { type: 'many2one', string: 'apr.field.fallback_user', reference: 'users' },
  state: { type: 'enum', string: 'apr.field.state' },
  enteredAt: { type: 'datetime', string: 'apr.field.entered_at' },
  closedAt: { type: 'datetime', string: 'apr.field.closed_at' },
  dueAt: { type: 'datetime', string: 'apr.field.due_at' },
  escalatedAt: { type: 'datetime', string: 'apr.field.escalated_at' },
  approvalsRequired: { type: 'integer', string: 'apr.field.approvals_required' },
  approvalsReceived: { type: 'integer', string: 'apr.field.approvals_received' },
  decidedByUserId: { type: 'many2one', string: 'apr.field.decided_by', reference: 'users' },
  decisionRationale: { type: 'text', string: 'apr.field.decision_rationale' },
}

const actionFields: FM = {
  runId: { type: 'many2one', string: 'apr.field.run', reference: 'acc_approval_runs' },
  stepId: { type: 'many2one', string: 'apr.field.step', reference: 'acc_approval_steps' },
  actionKind: { type: 'enum', string: 'apr.field.action_kind' },
  occurredAt: { type: 'datetime', string: 'apr.field.occurred_at' },
  actorUserId: { type: 'many2one', string: 'apr.field.actor', reference: 'users' },
  actorRoleCode: { type: 'string', string: 'apr.field.actor_role' },
  onBehalfOfUserId: { type: 'many2one', string: 'apr.field.on_behalf_of', reference: 'users' },
  comment: { type: 'text', string: 'apr.field.comment' },
  reassignedToUserId: { type: 'many2one', string: 'apr.field.reassigned_to', reference: 'users' },
  reassignmentReason: { type: 'string', string: 'apr.field.reassignment_reason' },
}

const delegationFields: FM = {
  fromUserId: { type: 'many2one', string: 'apr.field.from_user', reference: 'users' },
  toUserId: { type: 'many2one', string: 'apr.field.to_user', reference: 'users' },
  fallbackToUserId: { type: 'many2one', string: 'apr.field.fallback_user', reference: 'users' },
  delegationKind: { type: 'enum', string: 'apr.field.delegation_kind' },
  scopeRoleCodes: { type: 'tags', string: 'apr.field.scope_roles' },
  scopeModels: { type: 'tags', string: 'apr.field.scope_models' },
  maxAmount: { type: 'decimal', string: 'apr.field.max_amount' },
  maxAmountCurrencyCode: { type: 'string', string: 'apr.field.currency' },
  effectiveFrom: { type: 'datetime', string: 'apr.field.effective_from' },
  effectiveTo: { type: 'datetime', string: 'apr.field.effective_to' },
  isActive: { type: 'boolean', string: 'apr.field.active' },
  reason: { type: 'string', string: 'apr.field.reason' },
}

export const allApprovalsViews = [
  ...auto('approvalpolicy', 'ApprovalPolicy', policyFields, 'flowKind'),
  ...auto('approvalrun', 'ApprovalRun', runFields, 'state'),
  ...auto('approvalstep', 'ApprovalStep', stepFields, 'state'),
  ...auto('approvalaction', 'ApprovalAction', actionFields),
  ...auto('approvaldelegation', 'ApprovalDelegation', delegationFields),
]

export { allApprovalsViews as allViews }
