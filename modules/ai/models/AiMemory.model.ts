import { BaseModel, Model } from '@buildlish/core'

/**
 * AiMemory — the long-lived knowledge tier for agents and teams.
 *
 * One row per discrete memory: a fact, a preference, an event the
 * system observed, or a document chunk. Memories are scoped so the
 * sales agent doesn't accidentally surface an HR memory, and so
 * tenant boundaries hold even when the LLM is curious.
 *
 * Storage rationale:
 *   - `text` is the canonical form an LLM reads.
 *   - `embedding` is jsonb today; the column is sized to flip to
 *     `vector(1536)` once pgvector is installed without a model
 *     rewrite — MemoryStore.search() falls back to lexical similarity
 *     until then. `embeddingModel` records which encoder produced it
 *     so we never compare across incompatible vector spaces.
 *   - `subject` is a stable (model, id) pointer — what the memory is
 *     *about*. A memory about a customer references `companies.uuid`;
 *     the customer's deletion can cascade memory cleanup or not (the
 *     `softLink` field controls that).
 *   - `validFrom` / `validUntil` make memories time-aware so
 *     superseded facts ("ACME's primary contact is X" → "...is Y")
 *     don't both show up in retrieval.
 *
 * Provenance: every memory keeps `source` (extractor that produced
 * it) + `sourceRef` (the run id, model event id, or document chunk
 * id). This means an admin can trace any memory back to its origin —
 * critical when a memory turns out to be wrong.
 */
@Model({
  tableName: 'ai_memories',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'Long-lived memory entry (fact, preference, event, insight, document chunk) consumed by agents and teams.',
    module: 'ai',
    nameField: 'text',
    summaryFields: ['kind', 'subjectModel', 'subjectId', 'scope', 'confidence', 'validFrom'],
  },
})
export class AiMemory extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    kind: {
      type: 'enum',
      enum: ['fact', 'preference', 'event', 'insight', 'document', 'episode', 'core'],
      required: true,
      help: '`core` is the always-present "what I currently believe" block for an agent (Letta-style). `episode` is an agent-run summary; the rest are extracted/declared knowledge.',
    },

    // ── Subject (what the memory is about) ──
    subjectModel: { type: 'string', length: 100, help: 'Table name the memory references — e.g. "companies", "users".' },
    subjectId: { type: 'uuid', help: 'Record id within subjectModel.' },
    softLink: { type: 'boolean', default: true, help: 'When true, deleting the subject does NOT cascade memory deletion (memory survives as historical context).' },

    // ── Content ──
    text: { type: 'text', required: true },
    /** Optional structured payload for memories that aren't just prose
     *  (e.g. an HR insight may carry { metric: 'tenure', value: 4.2 }). */
    data: { type: 'jsonb' },

    /** Obsidian-style tags. Free-form, lowercase, no leading `#`.
     *  Used by the graph viewer to colour nodes and by retrieval to
     *  bias toward topically-related memories without needing a vector
     *  encoder. */
    tags: { type: 'jsonb', help: 'Array<string> — e.g. ["accounting","late-payer"]' },

    // ── Embedding (pgvector-ready) ──
    embedding: { type: 'jsonb', help: 'Vector representation. jsonb today; column flips to vector(N) when pgvector is installed.' },
    embeddingModel: { type: 'string', length: 100, help: 'Encoder identifier — never compare vectors across different models.' },

    // ── Scope (who can see this memory) ──
    scope: {
      type: 'enum',
      enum: ['tenant', 'team', 'user', 'agent'],
      default: 'tenant',
      help: 'Visibility ceiling. tenant=everyone in tenant; team=members of teamId; user=just userId; agent=just the named agent.',
    },
    teamId: { type: 'uuid', reference: { table: 'groups', onDelete: 'SET NULL' } },
    userId: { type: 'uuid', reference: { table: 'users', onDelete: 'SET NULL' } },
    agentCode: { type: 'string', length: 100 },

    // ── Quality + lifecycle ──
    confidence: { type: 'decimal', default: 0.5, help: '0..1 — extractors emit low confidence; admins / agents can promote.' },
    validFrom: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    validUntil: { type: 'timestamptz', help: 'When set, retrieval ignores this memory after the timestamp.' },
    supersededBy: { type: 'uuid', help: 'Pointer to a later memory that replaces this one (e.g. updated contact info).' },

    // ── LRU promotion signals ──
    // Bumped by MemoryRetriever on every read so we can promote
    // frequently-recalled memories (confidence up) and demote dormant
    // ones (confidence down) via a periodic decay job. Mirrors the
    // operating-system page-cache analogy Letta uses.
    accessCount: { type: 'integer', default: 0 },
    lastAccessedAt: { type: 'timestamptz' },

    // ── Provenance ──
    source: { type: 'string', length: 100, help: 'Extractor or author — e.g. "insight_extractor", "user_form", "mcp_tool_save_memory".' },
    sourceRef: { type: 'string', length: 200, help: 'AiRun id, model event id, document chunk id — whatever lets you trace back.' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['subjectModel', 'subjectId'] },
    { columns: ['kind'] },
    { columns: ['scope', 'teamId'] },
    { columns: ['scope', 'userId'] },
    { columns: ['agentCode'] },
    { columns: ['validFrom'] },
    { columns: ['supersededBy'] },
  ]
}
