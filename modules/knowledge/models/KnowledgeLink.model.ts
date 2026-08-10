import { BaseModel, Model } from '@buildlish/core'

/**
 * KnowledgeLink — directed edge in the knowledge graph.
 *
 * Edge types describe *why* two nodes connect, so the AI can pick
 * the right traversal strategy:
 *
 *   wiki_link     — markdown [[link]] inside body text
 *   attached_to   — skill / entry pinned to a schema node
 *                   (skill 'draft_reply' attached_to model 'discuss_conversations')
 *   references    — explicit citation in a structured field
 *   derived_from  — version lineage (skill v2 derived_from v1) or
 *                   report derived_from underlying entries
 *   supersedes    — newer node replaces older for discovery
 *   responds_to   — playbook node responds_to a trigger node
 *   applies_when  — strategy node applies_when condition node holds
 *   tagged        — node tagged with a 'tag' node
 *   child_of      — collection membership (entry child_of collection)
 *
 * Weight is a hand-set or computed importance (0..1). Wiki links
 * default to 0.5; explicit `attached_to` defaults to 0.8.
 *
 * Edges are directional but the graph service treats them as
 * bidirectional with side-aware weights — incoming wiki_links boost
 * "backlinks" rank, outgoing show what a node depends on.
 */
@Model({
  tableName: 'knowledge_links',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
})
export class KnowledgeLink extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    fromNodeId: {
      type: 'uuid',
      required: true,
      reference: { table: 'knowledge_nodes', onDelete: 'CASCADE' },
    },
    toNodeId: {
      type: 'uuid',
      required: true,
      reference: { table: 'knowledge_nodes', onDelete: 'CASCADE' },
    },

    edgeType: {
      type: 'enum',
      enumName: 'knowledge_edge_type',
      enum: [
        'wiki_link',
        'attached_to',
        'references',
        'derived_from',
        'supersedes',
        'responds_to',
        'applies_when',
        'tagged',
        'child_of',
      ],
      required: true,
      default: 'wiki_link',
    },

    weight: { type: 'float', default: 0.5 },

    /** Free-form label shown on the graph viz when expanded
     *  ("see also", "next step", "see policy", etc). */
    label: { type: 'string', length: 100 },

    /** Source of truth: where did this edge come from?
     *
     *    'wiki'  — parsed from body markdown
     *    'user'  — manually drawn in the graph view
     *    'agent' — AI inferred (e.g. SkillProposer linking a new
     *              skill to its sibling)
     *    'auto'  — system-derived (schema hierarchy, refId join)
     */
    source: {
      type: 'enum',
      enumName: 'knowledge_edge_source',
      enum: ['wiki', 'user', 'agent', 'auto'],
      default: 'wiki',
    },

    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['fromNodeId'] },
    { columns: ['toNodeId'] },
    { columns: ['fromNodeId', 'toNodeId', 'edgeType'], unique: true },
    { columns: ['edgeType'] },
  ]
}
