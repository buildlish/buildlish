import { BaseModel, Model } from '@buildlish/core'

/**
 * KnowledgePlaybook — a runnable step list.
 *
 * Where a strategy describes intent, a playbook describes the
 * specific steps the team (or the AI) takes. Each step is a
 * JSON record with optional `toolCall` so the AI can execute it
 * directly, or a free-form `instruction` for the human.
 *
 * Playbooks are first-class skills' big sibling — many skills are
 * single-tool snippets, while a playbook is a multi-step recipe
 * with branches and pauses. When the AI invokes a playbook it
 * walks it linearly, pausing on `requireApproval: true` steps so
 * the user can sanity-check before destructive moves.
 *
 * The `steps` JSON is intentionally simple — not Activiti, not
 * BPMN, just enough structure for an LLM to follow. Complex
 * branching escapes into linked sub-playbooks rather than
 * deepening this schema.
 */
@Model({
  tableName: 'knowledge_playbooks',
  acl: false,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class KnowledgePlaybook extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', length: 200, required: true },
    slug: { type: 'string', length: 200, unique: true },
    description: { type: 'text' },

    /**
     * Shape (one element per step):
     *   {
     *     id: 'step_1',
     *     title: 'Pull last 90 days of touches',
     *     instruction: 'Use read.list on crm_activities …',
     *     toolCall?: { name: 'read.list', args: {...} },
     *     branch?: { onResult: {...}, goto: 'step_X' },
     *     requireApproval?: true,
     *     timeoutMs?: 60_000,
     *   }
     */
    steps: { type: 'jsonb' },

    /** Domain expression — same shape as strategies. Restricts
     *  when the playbook is offered as a recommendation. */
    targetCondition: { type: 'jsonb' },

    /** When a step calls a skill or workflow, declare it here so
     *  the manifest can warn if a dependency is missing. */
    requiresSkills: { type: 'array', arrayType: 'string' },
    requiresWorkflows: { type: 'array', arrayType: 'string' },

    status: {
      type: 'enum',
      enumName: 'knowledge_playbook_status',
      enum: ['draft', 'active', 'archived'],
      default: 'draft',
    },

    authorRef: { type: 'string', length: 100 },
    ownerId: { type: 'uuid' },

    /** Rolling success stats — populated by `AiRun` post-hook when
     *  a run executes a playbook step path. */
    invocationCount: { type: 'integer', default: 0 },
    successCount: { type: 'integer', default: 0 },
    avgDurationMs: { type: 'integer', default: 0 },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['slug'] },
    { columns: ['status'] },
  ]
}
