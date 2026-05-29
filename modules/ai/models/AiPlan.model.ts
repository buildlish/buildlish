import { BaseModel, Model } from '@buildlish/core'

/**
 * AiPlan — explicit decomposition of a task into ordered steps.
 *
 * Used by PlannerAgent for "plan, then execute" flows. Each step is
 * a `{ id, agentCode|toolName, input, status, runId? }` entry in
 * `steps` (jsonb). The runtime walks steps in order (or in parallel
 * where `dependsOn` is set), opens an AiRun per step, links it back
 * via `runId`, and updates the plan's `status`.
 *
 * Why a separate table from AiRun:
 *   - One plan can produce many runs (one per step + sub-fan-outs).
 *   - Plans are resumable: a crashed gateway picks them up on boot.
 *   - The UI shows a plan as a "todo list the agent is working
 *     through" — distinct from a flat conversation transcript.
 *
 * `subjectModel + subjectId` lets us anchor plans to records so
 * "the plan for invoice INV-42" surfaces in that record's sidebar.
 */
@Model({
  tableName: 'ai_plans',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'An ordered/dependency-graph plan of agent + tool steps. Created by PlannerAgent; executed by PlanRunner.',
    module: 'ai',
    nameField: 'goal',
    summaryFields: ['goal', 'status', 'stepCount', 'completedSteps', 'createdAt'],
  },
})
export class AiPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    goal: { type: 'string', required: true, length: 500, help: 'One-line statement of what the plan should accomplish.' },
    rationale: { type: 'text', help: 'Why this plan, not another — emitted by the planner LLM.' },

    /** Anchor record for plans about a specific thing. */
    subjectModel: { type: 'string', length: 100 },
    subjectId: { type: 'uuid' },

    /** Author of the plan. */
    plannerAgentCode: { type: 'string', length: 100 },
    rootRunId: { type: 'uuid', help: 'AiRun id of the planner invocation that produced this plan.' },

    /** Ordered list of step objects. Shape per step:
     *    { id, label, kind: 'agent'|'tool', target: agentCode|toolName,
     *      input, dependsOn: string[], status, runId?, output?, error? }
     */
    steps: { type: 'jsonb', help: 'The plan itself. Array<PlanStep>.' },
    stepCount: { type: 'integer', default: 0 },
    completedSteps: { type: 'integer', default: 0 },

    status: {
      type: 'enum',
      enum: ['draft', 'approved', 'running', 'succeeded', 'failed', 'cancelled'],
      default: 'draft',
      required: true,
    },

    /** Approval gate — when true the plan won't auto-execute, it
     *  needs an explicit `plan_approve` action. Use for high-stakes
     *  decompositions. */
    requireApproval: { type: 'boolean', default: false },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['status'] },
    { columns: ['subjectModel', 'subjectId'] },
    { columns: ['plannerAgentCode'] },
    { columns: ['rootRunId'] },
  ]
}
