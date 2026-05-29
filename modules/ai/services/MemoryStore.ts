import { AiMemory } from '../models/AiMemory.model'
import { MemoryGraph } from './MemoryGraph'

/**
 * MemoryStore — write/search interface over AiMemory.
 *
 * Two backends, transparent to the caller:
 *
 *   - Vector path: when an `EmbeddingProvider` is registered, writes
 *     compute and store an embedding; reads do cosine similarity. The
 *     embedding column is jsonb today so this works on stock Postgres;
 *     the moment pgvector is installed you flip the column type and
 *     point `searchVector()` at the `<=>` operator without touching
 *     callers.
 *
 *   - Lexical fallback: when no embedder is registered (dev, on-prem
 *     without an API key), `search()` does an ILIKE token scan +
 *     subject-match boost. Same call shape, lower recall.
 *
 * Scope enforcement is mandatory — the store *never* returns a memory
 * that doesn't pass the caller's `viewerScope` test. Bugs that try to
 * widen scope at the SQL layer never reach this method because every
 * search funnels through `filterByScope()`.
 */

export interface ViewerScope {
  userId?: string | null
  teamIds?: string[]
  agentCode?: string | null
}

export interface MemoryWriteInput {
  kind: 'fact' | 'preference' | 'event' | 'insight' | 'document' | 'episode' | 'core'
  text: string
  subjectModel?: string
  subjectId?: string
  scope?: 'tenant' | 'team' | 'user' | 'agent'
  teamId?: string
  userId?: string
  agentCode?: string
  confidence?: number
  validFrom?: Date
  validUntil?: Date
  source: string
  sourceRef?: string
  data?: Record<string, any>
}

export interface MemorySearchOptions {
  /** Free-text query. When an embedder is registered this drives vector search; otherwise ILIKE. */
  query?: string
  /** Restrict to memories about a specific record. */
  subjectModel?: string
  subjectId?: string
  /** Filter by kind. */
  kinds?: Array<'fact' | 'preference' | 'event' | 'insight' | 'document' | 'episode' | 'core'>
  /** Restrict to a specific agent's scope. */
  agentCode?: string
  /** Cap returned rows. */
  limit?: number
  /** Discard memories older than this date. */
  since?: Date
}

export type EmbeddingProvider = (texts: string[]) => Promise<number[][]>

export class MemoryStore {
  private static embedder: EmbeddingProvider | null = null

  /** Plug in an embedding provider. The encoder identifier is stored on
   *  every memory so we never mix vector spaces. */
  static registerEmbedder(name: string, fn: EmbeddingProvider): void {
    this.embedderName = name
    this.embedder = fn
  }

  static hasEmbedder(): boolean { return !!this.embedder }
  static getEmbedderName(): string | null { return this.embedderName }
  private static embedderName: string | null = null

  /**
   * Write one memory. Computes the embedding when an embedder is
   * registered; stores `null` otherwise (search falls back to ILIKE).
   * Returns the created row.
   */
  static async write(input: MemoryWriteInput): Promise<any> {
    let embedding: number[] | null = null
    if (this.embedder) {
      try {
        const vectors = await this.embedder([input.text])
        embedding = vectors[0] || null
      } catch { /* embedder failure shouldn't lose the memory; lexical search still works */ }
    }

    const payload: any = {
      kind: input.kind,
      subjectModel: input.subjectModel || null,
      subjectId: input.subjectId || null,
      text: input.text,
      data: input.data || null,
      embedding,
      embeddingModel: embedding ? this.embedderName : null,
      scope: input.scope || 'tenant',
      teamId: input.teamId || null,
      userId: input.userId || null,
      agentCode: input.agentCode || null,
      confidence: input.confidence ?? 0.5,
      validFrom: input.validFrom || new Date(),
      validUntil: input.validUntil || null,
      source: input.source,
      sourceRef: input.sourceRef || null,
    }
    const row: any = await AiMemory.create(payload)
    // Index wikilinks + #tags into the graph as a side-effect of write.
    // Failures here never block the write — the memory exists, the
    // graph is just slightly incomplete until a re-index.
    if (row?.id) {
      try { await MemoryGraph.indexMemory({ id: row.id, text: input.text, tags: row.tags }) } catch { /* ignore */ }
    }
    return row
  }

  /**
   * Write many memories in one batch — used by InsightExtractor when
   * a single record event yields multiple facts.
   */
  static async writeMany(inputs: MemoryWriteInput[]): Promise<any[]> {
    const out: any[] = []
    // Embed in one round-trip when possible.
    let vectors: (number[] | null)[] = inputs.map(() => null)
    if (this.embedder && inputs.length > 0) {
      try {
        vectors = await this.embedder(inputs.map(i => i.text))
      } catch { /* lexical fallback */ }
    }
    for (let i = 0; i < inputs.length; i++) {
      const input = inputs[i]
      if (!input) continue
      out.push(await AiMemory.create({
        kind: input.kind,
        subjectModel: input.subjectModel || null,
        subjectId: input.subjectId || null,
        text: input.text,
        data: input.data || null,
        embedding: vectors[i] || null,
        embeddingModel: vectors[i] ? this.embedderName : null,
        scope: input.scope || 'tenant',
        teamId: input.teamId || null,
        userId: input.userId || null,
        agentCode: input.agentCode || null,
        confidence: input.confidence ?? 0.5,
        validFrom: input.validFrom || new Date(),
        validUntil: input.validUntil || null,
        source: input.source,
        sourceRef: input.sourceRef || null,
      } as any))
    }
    return out
  }

  /**
   * Search the memory store. Vector path when available; lexical
   * fallback otherwise. Always filters by scope before returning.
   */
  static async search(
    viewer: ViewerScope,
    options: MemorySearchOptions,
  ): Promise<any[]> {
    // Cheap-first: subject-anchored memories are by far the most useful
    // for an agent looking at a record, so when subject is provided we
    // bias toward those.
    const limit = options.limit || 20

    let rows: any[] = []
    if (this.embedder && options.query) {
      // Vector path: compute query embedding, fetch a wider candidate
      // pool by metadata, rank by cosine. We do the ranking in-process
      // until pgvector is wired; that's fine for the typical retrieval
      // size of <1000 memories per tenant.
      let qVec: number[] | null = null
      try { qVec = (await this.embedder([options.query]))[0] || null } catch { qVec = null }
      const candidates = await this.fetchCandidates(options, Math.max(limit * 5, 100))
      if (qVec) {
        rows = candidates
          .map(r => ({ row: r, score: cosine(qVec!, (r.embedding as any) || []) }))
          .sort((a, b) => b.score - a.score)
          .slice(0, limit)
          .map(x => x.row)
      } else {
        rows = candidates.slice(0, limit)
      }
    } else {
      // Lexical fallback.
      const where: Record<string, any> = {}
      if (options.subjectModel) where.subjectModel = options.subjectModel
      if (options.subjectId) where.subjectId = options.subjectId
      if (options.kinds?.length) where.kind = options.kinds
      rows = await AiMemory.findAll({ where, limit: limit * 3 } as any).catch(() => [])
      if (options.query) {
        const q = options.query.toLowerCase()
        rows = rows
          .filter(r => typeof r.text === 'string' && r.text.toLowerCase().includes(q))
          .slice(0, limit)
      } else {
        rows = rows.slice(0, limit)
      }
    }

    const now = new Date()
    return rows
      .filter(r => !r.supersededBy)
      .filter(r => !r.validUntil || new Date(r.validUntil) > now)
      .filter(r => !options.since || new Date(r.validFrom || r.createdAt) >= options.since)
      .filter(r => this.passesScope(r, viewer))
  }

  /**
   * Mark `oldId` as superseded by `newId`. Doesn't delete the old row —
   * historical context survives so agents can explain *why* the answer
   * changed.
   */
  static async supersede(oldId: string, newId: string): Promise<void> {
    try { await AiMemory.update(oldId, { supersededBy: newId } as any) } catch { /* ignore */ }
  }

  // ── helpers ──

  private static async fetchCandidates(opts: MemorySearchOptions, n: number): Promise<any[]> {
    const where: Record<string, any> = {}
    if (opts.subjectModel) where.subjectModel = opts.subjectModel
    if (opts.subjectId) where.subjectId = opts.subjectId
    if (opts.kinds?.length) where.kind = opts.kinds
    return AiMemory.findAll({ where, limit: n } as any).catch(() => [])
  }

  /** Hard scope check applied after every fetch. */
  private static passesScope(row: any, viewer: ViewerScope): boolean {
    switch (row.scope) {
      case 'tenant':
        return true // tenant-isolation is enforced at the model layer; this is intra-tenant
      case 'user':
        return !!viewer.userId && row.userId === viewer.userId
      case 'team':
        return !!viewer.teamIds && Array.isArray(viewer.teamIds) && viewer.teamIds.includes(row.teamId)
      case 'agent':
        return !!viewer.agentCode && row.agentCode === viewer.agentCode
      default:
        return false
    }
  }
}

/** Cosine similarity, defensive against empty / mismatched vectors. */
function cosine(a: number[], b: number[]): number {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length === 0 || a.length !== b.length) return 0
  let dot = 0, na = 0, nb = 0
  for (let i = 0; i < a.length; i++) {
    const x = a[i] || 0
    const y = b[i] || 0
    dot += x * y
    na += x * x
    nb += y * y
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0
}
