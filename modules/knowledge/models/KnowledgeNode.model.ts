import { BaseModel, Model } from '@buildlish/core'

/**
 * KnowledgeNode — the single node table for the unified graph.
 *
 * Every "thing the AI might know or reference" is a node here:
 *
 *   • Schema nodes (auto-seeded, no refId)
 *       type='workspace'  key='workspace'
 *       type='module'     key='crm'
 *       type='model'      key='crm.leads'
 *       type='field'      key='crm.leads.email'
 *       type='relation'   key='crm.leads<->crm.accounts'
 *
 *   • First-class records (refModel + refId point back to row)
 *       type='skill'      refModel='ai_skills'              refId=skill.id
 *       type='entry'      refModel='knowledge_entries'      refId=entry.id
 *       type='strategy'   refModel='knowledge_strategies'   refId=...
 *       type='playbook'   refModel='knowledge_playbooks'    refId=...
 *       type='report'     refModel='knowledge_reports'      refId=...
 *
 *   • Organisational nodes
 *       type='tag'         key='tag:vip'
 *       type='collection'  key='collection:saas-growth'
 *
 * Edges live in `knowledge_links`. The triple (type, key) is unique
 * per tenant — auto-seeded nodes are idempotent on boot, and the
 * graph never duplicates a `crm.leads` model node even if multiple
 * services try to seed it.
 *
 * Embedding column is populated on save by the indexer so semantic
 * search ("show me everything about Q4 renewals") works alongside
 * graph traversal — vector similarity gives a soft neighbourhood
 * that complements the hard wiki-link edges.
 */
@Model({
  tableName: 'knowledge_nodes',
  acl: false,
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
})
export class KnowledgeNode extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    type: {
      type: 'enum',
      enumName: 'knowledge_node_type',
      enum: [
        'workspace',
        'module',
        'model',
        'field',
        'relation',
        'skill',
        'entry',
        'strategy',
        'playbook',
        'report',
        'tag',
        'collection',
      ],
      required: true,
    },

    /** Canonical key — unique per (tenantId, type, key). */
    key: { type: 'string', length: 200, required: true },

    title: { type: 'string', length: 200 },
    /** One-line description used in graph thumbnails + the AI's
     *  prompt summaries. Keep tight (≤160 chars). */
    summary: { type: 'text' },

    /** Pointer back to a first-class row when applicable. */
    refModel: { type: 'string', length: 100 },
    refId: { type: 'uuid' },

    /** Parent in the schema hierarchy (model → module → workspace).
     *  Not used for `entry`/`strategy` etc — those use collection
     *  links instead. Cheap to follow upwards for context walks. */
    parentNodeId: {
      type: 'uuid',
      reference: { table: 'knowledge_nodes', onDelete: 'SET NULL' },
    },

    /** Semantic embedding for "fuzzy graph" recall. The indexer
     *  fills this from `title + summary + body excerpt`. */
    embedding: { type: 'vector', dimensions: 1536 },

    /** Auto-derived nodes shouldn't be human-edited directly — they
     *  re-seed on boot. Persists across re-seed to avoid churn. */
    autoDerived: { type: 'boolean', default: false },

    metadata: { type: 'jsonb' },

    /** Aggregated relevance signal: link count + skill stats + recent
     *  use. Updated by KnowledgeGraph.recomputeScore(). The AI ranks
     *  by this when slicing the graph. */
    score: { type: 'float', default: 0 },

    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['type', 'key'], unique: true },
    { columns: ['parentNodeId'] },
    { columns: ['refModel', 'refId'] },
    { columns: ['autoDerived'] },
    { columns: ['score'] },
  ]
}
