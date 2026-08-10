import { BaseModel, Model } from '@buildlish/core'

/**
 * KnowledgePinnedExample — a canonical few-shot record attached to
 * a graph node.
 *
 * Where `KnowledgeEntry` is freeform documentation, a pinned
 * example is structured demonstration material the team has
 * confirmed canonical:
 *
 *   { input, expectedOutput, why }
 *
 * Use cases:
 *   • Skill node — "for `discuss.draft_reply` on `whatsapp`,
 *     this is the tone we want."
 *   • Field node — "for `crm_leads.lost_reason`, here are three
 *     accepted free-text examples."
 *   • Model node — "for `crm_leads`, here are three exemplary
 *     filled rows."
 *
 * Loaded into the prompt when the AI walks to the attached node
 * during graph slicing. `weight` lets us hoist gold examples
 * above merely good ones; `expiresAt` lets us age out examples
 * tied to deprecated workflows.
 *
 * `counterExample = true` flags rows the AI should NOT replicate.
 * These come from down-voted runs the user explicitly marked as
 * "do not do this again".
 */
@Model({
  tableName: 'knowledge_pinned_examples',
  acl: true,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class KnowledgePinnedExample extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    /** The node this example is anchored to. */
    nodeId: {
      type: 'uuid',
      required: true,
      reference: { table: 'knowledge_nodes', onDelete: 'CASCADE' },
    },

    title: { type: 'string', length: 200 },
    /** What the user / record / input looked like. */
    input: { type: 'jsonb', required: true },
    /** What the desired output / action / response was. */
    expectedOutput: { type: 'jsonb' },
    /** Free-text explanation — `why` is what makes the example
     *  useful for the next model run. Keep tight. */
    why: { type: 'text' },

    /** Higher = more important. Defaults to 1. Used as a tiebreaker
     *  when more examples exist than the prompt budget allows. */
    weight: { type: 'float', default: 1 },

    /** Set true when this is an anti-example — "never do this". */
    counterExample: { type: 'boolean', default: false },

    /** Optional provenance — what AiRun did this example come from? */
    derivedFromRunId: { type: 'uuid' },

    /** When this example stops being canonical. NULL = never. */
    expiresAt: { type: 'datetime' },

    isActive: { type: 'boolean', default: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['nodeId'] },
    { columns: ['counterExample'] },
    { columns: ['weight'] },
    { columns: ['expiresAt'] },
  ]
}
