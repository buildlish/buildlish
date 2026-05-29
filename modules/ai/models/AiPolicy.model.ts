import { BaseModel, Model } from '@buildlish/core'

/**
 * AiPolicy — declarative reactive automation: "when X happens on
 * model Y, run agent Z under user U with these caps."
 *
 * This is the OpenClaw-style autonomous layer translated into
 * Buildlish primitives. Policies are evaluated by an event-bus
 * subscriber that fires the AgentHarness with the recorded run-as
 * identity. Crucially: the run-as user is *recorded explicitly* —
 * there is no implicit elevation. If the policy was created by an
 * admin but specifies runAs=lead.owner, the agent runs with the
 * lead owner's permissions, not the admin's.
 *
 * Pre-conditions enforced by SecurityGate before the agent ever
 * starts:
 *   - runAsUserId resolves to an active user
 *   - the policy's toolGrants are a subset of what that user can use
 *   - tenant budget is not exhausted
 *   - cool-down window since last fire on the same recordId is honoured
 */
@Model({
  tableName: 'ai_policies',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A declarative trigger: when an event happens on a model, run an agent under a specified identity within budget caps.',
    module: 'ai',
    nameField: 'name',
    summaryFields: ['code', 'name', 'targetModel', 'event', 'agentCode', 'isActive'],
    approvalRequired: ['create', 'update', 'delete'],
  },
})
export class AiPolicy extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 100 },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // ── Trigger ──
    targetModel: { type: 'string', required: true, length: 100, help: 'Table name the event is observed on.' },
    event: {
      type: 'enum',
      enum: ['created', 'updated', 'deleted', 'status_changed', 'field_changed', 'cron'],
      required: true,
    },
    condition: { type: 'jsonb', help: 'Optional domain expression evaluated against the new record state.' },
    cronExpression: { type: 'string', length: 100, help: 'Required when event=cron.' },

    // ── Action ──
    // Exactly one of agentCode / workflowCode must be set. The runner
    // dispatches to whichever is present: agent path goes through
    // AgentHarness (LLM-driven), workflow path goes through
    // WorkflowExecutor (DAG-driven). Both inherit `runAs` identity +
    // budget caps from this policy.
    agentCode: { type: 'string', length: 100, help: 'AiAgent.code to invoke. Mutually exclusive with workflowCode.' },
    workflowCode: { type: 'string', length: 100, help: 'workflow_workflows.code to execute. Mutually exclusive with agentCode.' },
    inputTemplate: { type: 'jsonb', help: 'Arguments passed to the agent / workflow; supports {{record.x}} interpolation.' },

    // ── Identity (P1: agent runs as a real user, not a service account) ──
    runAsUserId: { type: 'uuid', help: 'When set, the agent runs with this user\'s permissions.' },
    runAsExpression: { type: 'string', length: 200, help: 'Alternative: a path expression like "record.ownerId" resolved per fire.' },

    // ── Security caps ──
    toolGrants: { type: 'jsonb', help: 'Explicit MCP tool allow-list — narrower than the agent\'s; "*" not allowed.' },
    budget: { type: 'jsonb', help: '{ maxToolCalls, maxTokens, walltimeSeconds } caps per fire.' },
    requireApproval: { type: 'boolean', default: false, help: 'If true, the fire creates a pending run that an admin must approve before execution.' },

    /** Rima-style dispatch mode. `execute` runs the agent or workflow
     *  immediately (legacy behaviour). `suggest` always emits an
     *  AiSuggestion for human verdict instead of mutating. `review_below_confidence`
     *  is the smart default — high-confidence outputs auto-apply,
     *  low-confidence ones queue for human review. Threshold lives
     *  on the agent.confidenceThreshold (default 0.8). */
    mode: {
      type: 'enum',
      enum: ['execute', 'suggest', 'review_below_confidence'],
      default: 'execute',
    },

    cooldownSeconds: { type: 'integer', default: 0, help: 'Per-record cool-down to prevent loops.' },
    maxFiresPerHour: { type: 'integer', help: 'Tenant-wide rate limit; null = unlimited (still bounded by AiBudget).' },

    isActive: { type: 'boolean', default: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['targetModel', 'event'] },
    { columns: ['isActive'] },
  ]
}
