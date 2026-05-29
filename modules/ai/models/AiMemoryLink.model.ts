import { BaseModel, Model } from '@buildlish/core'

/**
 * AiMemoryLink — directed edge between memories and other graph nodes.
 *
 * The graph is the Obsidian-style mental model translated into a
 * relational table: every memory is a node, every link is an edge,
 * and the viewer renders the cloud of facts around any focal point
 * (a record, a memory, a tag, an agent).
 *
 * Endpoint kinds the graph understands:
 *
 *   - `memory`  — edge points at another AiMemory.id
 *   - `record`  — edge points at a domain record (model + id)
 *   - `tag`     — edge points at a tag string (the tag becomes a
 *                 first-class node in the rendered graph)
 *   - `agent`   — edge points at an AiAgent.code (which agents care
 *                 about which memories)
 *
 * Relation kinds carry the *meaning* of the edge — render style and
 * graph traversal cost depend on it:
 *
 *   - `mentions`     — wikilink-style implicit reference, weak signal
 *   - `derived_from` — this memory was extracted/computed from that one
 *   - `supersedes`   — overrides an earlier memory (mirror of
 *                       AiMemory.supersededBy for graph queries)
 *   - `tagged`       — links a memory to one of its tags
 *   - `subject_of`   — links a memory to the record it's about
 *   - `related`      — generic association, lowest weight
 *
 * Edges are append-only in spirit (the wikilink parser does upserts so
 * re-saving a memory doesn't duplicate edges) but soft-delete is on so
 * a wrong link can be removed without losing its history.
 */
@Model({
  tableName: 'ai_memory_links',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'Directed edge in the memory graph: from one memory to a memory, record, tag, or agent.',
    module: 'ai',
    nameField: 'relation',
    summaryFields: ['fromMemoryId', 'toKind', 'toRef', 'relation', 'weight'],
  },
})
export class AiMemoryLink extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    fromMemoryId: { type: 'uuid', required: true, reference: { table: 'ai_memories', onDelete: 'CASCADE' } },

    toKind: { type: 'enum', enum: ['memory', 'record', 'tag', 'agent'], required: true },
    /** Resolved reference per kind:
     *    memory → ai_memories.id
     *    record → "{tableName}:{recordId}" composite
     *    tag    → the tag string
     *    agent  → ai_agents.code
     */
    toRef: { type: 'string', required: true, length: 300 },

    relation: {
      type: 'enum',
      enum: ['mentions', 'derived_from', 'supersedes', 'tagged', 'subject_of', 'related'],
      default: 'related',
    },
    weight: { type: 'decimal', default: 1.0, help: 'Graph-traversal cost / render edge thickness. 0..1 typical.' },

    /** Where the link came from — `wikilink` for auto-parsed,
     *  `extractor` for InsightExtractor-emitted, `user` for explicit
     *  saves. Lets the viewer filter "show only links humans created." */
    source: { type: 'enum', enum: ['wikilink', 'extractor', 'user', 'agent', 'system'], default: 'system' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['fromMemoryId'] },
    { columns: ['toKind', 'toRef'] },
    { columns: ['fromMemoryId', 'toKind', 'toRef', 'relation'], unique: true },
    { columns: ['relation'] },
  ]
}
