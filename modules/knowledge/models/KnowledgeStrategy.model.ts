import { BaseModel, Model } from '@buildlish/core'

/**
 * KnowledgeStrategy — a structured "how we approach X" record.
 *
 * Where `KnowledgeEntry` is free-form markdown, a strategy is the
 * canonical way the AI thinks about a business problem:
 *
 *   • `goal`            — what success looks like
 *   • `targetCondition` — when does this strategy apply?
 *   • `principles`      — the non-negotiables
 *   • `playbookIds`     — concrete procedures to execute it
 *   • `metrics`         — how we measure if it's working
 *   • `evidence`        — entries (post-mortems, customer data)
 *                          that ground the strategy
 *
 * The AI loads strategies via `applies_when` edges. When a user
 * focuses on a record matching a strategy's `targetCondition`
 * (e.g. "lead is enterprise tier"), the strategy is hoisted into
 * the auto-context AHEAD of generic skills. This is how the AI
 * goes from "doing a task" to "executing a defined approach".
 *
 * Strategies are versioned via the `knowledge_links.derived_from`
 * edge — a refined strategy supersedes its parent without losing
 * the lineage.
 */
@Model({
  tableName: 'knowledge_strategies',
  acl: false,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class KnowledgeStrategy extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', length: 200, required: true },
    slug: { type: 'string', length: 200, unique: true },

    /** One-paragraph summary the AI uses when pre-empting a turn.
     *  Hard cap at ~400 chars enforced by the editor. */
    summary: { type: 'text' },

    goal: { type: 'text' },

    /** Domain expression that decides when the strategy applies.
     *  Same shape as the rest of the system:
     *    [["lead.tier","=","enterprise"], ["lead.country","=","SA"]]
     *
     *  The AI runs this against the focal record; matches hoist
     *  the strategy into prompt context with `applies_when`
     *  edges. */
    targetCondition: { type: 'jsonb' },

    /** Bulleted list of principles. Stored as JSON array for cheap
     *  per-bullet rendering and updates. */
    principles: { type: 'jsonb' },

    /** Playbook ids that operationalise this strategy. Many-to-
     *  many is via `knowledge_links.responds_to` edges so the
     *  graph stays the source of truth — this column is just a
     *  fast-path cache for the editor. */
    playbookIds: { type: 'array', arrayType: 'uuid' },

    /** Metrics tracked. Each: { code, name, target, source }.
     *  `source` is a model / view code so dashboards can render
     *  the live number alongside the strategy. */
    metrics: { type: 'jsonb' },

    /** Lifecycle. `proposed` strategies come from the agent
     *  (SkillProposer's strategy-mode); humans accept/reject. */
    status: {
      type: 'enum',
      enumName: 'knowledge_strategy_status',
      enum: ['proposed', 'active', 'paused', 'retired'],
      default: 'proposed',
    },

    /** Provenance of the proposal — `system` for human-authored,
     *  `agent_<code>` for agent-authored, `user_<id>` for direct
     *  authoring. Drives the trust/review path. */
    authorRef: { type: 'string', length: 100 },

    ownerId: { type: 'uuid' },

    /** Verdict roll-up — accepted minus rejected outcomes the
     *  strategy has produced. Updated by the verdict loop when
     *  feedback ties to a turn that loaded this strategy. */
    netVerdictScore: { type: 'integer', default: 0 },

    /** Cached count of `applies_when` evaluations that matched —
     *  i.e. how often this strategy got picked. Used for ranking
     *  in the strategy library. */
    invocationCount: { type: 'integer', default: 0 },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['slug'] },
    { columns: ['status'] },
    { columns: ['authorRef'] },
  ]
}
