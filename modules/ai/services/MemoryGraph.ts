import { AiMemory } from '../models/AiMemory.model'
import { AiMemoryLink } from '../models/AiMemoryLink.model'

/**
 * MemoryGraph — the Obsidian-style knowledge layer for AiMemory.
 *
 * Two halves:
 *
 *   1. **Wikilink parser** — on memory write/update we scan the text
 *      for `[[memory:UUID]]`, `[[record:table/uuid]]`, `[[tag:name]]`,
 *      `[[agent:code]]`, and `#tag` syntax. Each match upserts an
 *      `AiMemoryLink` row. Memories thus become *authored* graph
 *      nodes — writing a sentence creates edges the viewer renders.
 *
 *   2. **Sub-graph query** — `around(focal, hops)` does BFS from any
 *      focal node (record, memory, tag, agent) and returns the
 *      surrounding cloud. The viewer renders this as nodes + edges,
 *      same shape Obsidian's local graph uses.
 *
 * Why a separate service vs. inlining in MemoryStore? Because the
 * graph is a *derived* index — the source of truth is `AiMemory.text`
 * (the writing) plus `AiMemoryLink` (the resolved edges). Keeping
 * extraction in one place means we can reparse old memories when the
 * link grammar evolves without touching the storage layer.
 */

// ── Wikilink grammar ──
//
// [[memory:abc-123]]                  → memory→memory link, relation=mentions
// [[record:companies/uuid]]           → memory→record link, relation=mentions
// [[tag:late-payer]] or #late-payer   → memory→tag link, relation=tagged
// [[agent:sales]]                     → memory→agent link, relation=mentions

const WIKILINK_RE = /\[\[(memory|record|tag|agent):([^\]\s][^\]]*)\]\]/g
const HASHTAG_RE = /(^|\s)#([a-z][a-z0-9_-]{0,49})\b/gi

export interface GraphNode {
  /** Globally-unique key the viewer uses for layout. Composite forms:
   *    memory:<uuid> | record:<table>:<id> | tag:<name> | agent:<code> */
  key: string
  kind: 'memory' | 'record' | 'tag' | 'agent'
  label: string
  /** Per-kind extras the viewer uses for styling (memory kind, agent
   *  code, tag name, model name). */
  meta?: Record<string, any>
}

export interface GraphEdge {
  from: string
  to: string
  relation: string
  weight: number
  source?: string
}

export interface SubGraph {
  focal: string
  nodes: GraphNode[]
  edges: GraphEdge[]
}

export class MemoryGraph {
  /**
   * Parse a memory's text and upsert AiMemoryLink rows for every
   * resolvable reference. Returns the count of links created /
   * updated. Safe to re-run on the same memory.
   *
   * Side-effect note: tags also get appended to the memory's `tags`
   * array so the lexical retriever can boost on them, even when the
   * graph table isn't queried.
   */
  static async indexMemory(memory: { id: string; text: string; tags?: string[] }): Promise<number> {
    if (!memory?.id || !memory.text) return 0
    const seen = new Set<string>()
    const links: Array<{
      toKind: 'memory' | 'record' | 'tag' | 'agent'
      toRef: string
      relation: 'mentions' | 'tagged' | 'related'
    }> = []
    const tags = new Set<string>(Array.isArray(memory.tags) ? memory.tags : [])

    let m: RegExpExecArray | null
    WIKILINK_RE.lastIndex = 0
    while ((m = WIKILINK_RE.exec(memory.text)) !== null) {
      const kind = m[1] as 'memory' | 'record' | 'tag' | 'agent'
      const raw = (m[2] || '').trim()
      if (!raw) continue
      const ref = kind === 'record' ? raw.replace('/', ':') : raw
      const key = `${kind}:${ref}`
      if (seen.has(key)) continue
      seen.add(key)
      links.push({
        toKind: kind,
        toRef: ref,
        relation: kind === 'tag' ? 'tagged' : 'mentions',
      })
      if (kind === 'tag') tags.add(ref.toLowerCase())
    }

    HASHTAG_RE.lastIndex = 0
    while ((m = HASHTAG_RE.exec(memory.text)) !== null) {
      const tag = (m[2] || '').toLowerCase()
      const key = `tag:${tag}`
      if (seen.has(key)) continue
      seen.add(key)
      links.push({ toKind: 'tag', toRef: tag, relation: 'tagged' })
      tags.add(tag)
    }

    // Upsert links. The unique index on (fromMemoryId, toKind, toRef,
    // relation) means duplicate inserts are no-ops; we still issue
    // creates because the model layer doesn't expose ON CONFLICT yet.
    let written = 0
    for (const l of links) {
      try {
        const existing: any[] = await AiMemoryLink.findAll({
          where: { fromMemoryId: memory.id, toKind: l.toKind, toRef: l.toRef, relation: l.relation },
          limit: 1,
        } as any)
        if (Array.isArray(existing) && existing.length > 0) continue
        await AiMemoryLink.create({
          fromMemoryId: memory.id,
          toKind: l.toKind,
          toRef: l.toRef,
          relation: l.relation,
          source: 'wikilink',
          weight: 1.0,
        } as any)
        written++
      } catch { /* tolerate boot ordering / DB unavailable */ }
    }

    // Reflect tags onto the memory row so lexical retrieval can use them.
    if (tags.size > 0 && (!memory.tags || tags.size !== memory.tags.length)) {
      try { await AiMemory.update(memory.id, { tags: Array.from(tags) } as any) } catch { /* ignore */ }
    }

    return written
  }

  /**
   * BFS sub-graph around a focal point.
   *
   * `focal` is a node key in the same composite form the graph uses
   * (`memory:uuid`, `record:table:id`, `tag:name`, `agent:code`).
   * Expansion crosses every edge type by default; pass `relations` to
   * narrow it. Hop budget defaults to 1 — same as Obsidian's local
   * graph — because higher hop counts explode quickly in a connected
   * knowledge graph.
   */
  static async around(
    focal: string,
    hops: number = 1,
    options: { relations?: string[]; maxNodes?: number } = {},
  ): Promise<SubGraph> {
    const maxNodes = options.maxNodes ?? 200
    const relations = options.relations
    const nodes = new Map<string, GraphNode>()
    const edges: GraphEdge[] = []
    const visited = new Set<string>()

    // Seed the queue with the focal node.
    const queue: Array<{ key: string; depth: number }> = [{ key: focal, depth: 0 }]
    nodes.set(focal, await this.materialiseNode(focal))
    visited.add(focal)

    while (queue.length > 0 && nodes.size < maxNodes) {
      const head = queue.shift()
      if (!head) break
      const { key, depth } = head
      if (depth >= hops) continue

      const neighbours = await this.expand(key, relations)
      for (const { node, edge } of neighbours) {
        if (!nodes.has(node.key)) {
          nodes.set(node.key, node)
        }
        edges.push(edge)
        if (!visited.has(node.key)) {
          visited.add(node.key)
          queue.push({ key: node.key, depth: depth + 1 })
        }
        if (nodes.size >= maxNodes) break
      }
    }

    return { focal, nodes: Array.from(nodes.values()), edges }
  }

  /**
   * Expose the raw composite-key form so callers (MCP tool, route
   * handlers) can build a focal key without duplicating the grammar.
   */
  static keyFor(kind: 'memory' | 'record' | 'tag' | 'agent', ref: string): string {
    return kind === 'record' ? `record:${ref.replace('/', ':')}` : `${kind}:${ref}`
  }

  // ── internal: turn a key into a typed graph node ──
  private static async materialiseNode(key: string): Promise<GraphNode> {
    const idx = key.indexOf(':')
    if (idx < 0) return { key, kind: 'tag', label: key }
    const kind = key.slice(0, idx) as GraphNode['kind']
    const rest = key.slice(idx + 1)
    switch (kind) {
      case 'memory': {
        const rows: any[] = await AiMemory.findAll({ where: { id: rest }, limit: 1 } as any).catch(() => [])
        const row = rows[0]
        return {
          key, kind: 'memory',
          label: row?.text ? String(row.text).slice(0, 80) : `memory:${rest.slice(0, 8)}`,
          meta: row ? { memoryKind: row.kind, scope: row.scope, confidence: row.confidence, tags: row.tags || [] } : undefined,
        }
      }
      case 'record': {
        const [table, id] = rest.split(':')
        return { key, kind: 'record', label: `${table}:${(id || '').slice(0, 8)}`, meta: { table, id } }
      }
      case 'tag':
        return { key, kind: 'tag', label: `#${rest}`, meta: { tag: rest } }
      case 'agent':
        return { key, kind: 'agent', label: `@${rest}`, meta: { agentCode: rest } }
      default:
        return { key, kind: 'tag', label: key }
    }
  }

  /**
   * Return every direct neighbour of `key`. Outbound: links FROM this
   * memory. Inbound: links TO this memory/record/tag/agent. Both
   * directions are walked because Obsidian-style "backlinks" are the
   * whole point.
   */
  private static async expand(
    key: string,
    relations?: string[],
  ): Promise<Array<{ node: GraphNode; edge: GraphEdge }>> {
    const result: Array<{ node: GraphNode; edge: GraphEdge }> = []
    const idx = key.indexOf(':')
    if (idx < 0) return result
    const kind = key.slice(0, idx) as GraphNode['kind']
    const rest = key.slice(idx + 1)

    // Outbound: when the focal is a memory, walk its forward links.
    if (kind === 'memory') {
      const outbound: any[] = await AiMemoryLink.findAll({
        where: { fromMemoryId: rest },
        limit: 200,
      } as any).catch(() => [])
      for (const row of outbound) {
        if (relations && !relations.includes(row.relation)) continue
        const toKey = this.keyFor(row.toKind, row.toRef)
        const node = await this.materialiseNode(toKey)
        result.push({
          node,
          edge: { from: key, to: toKey, relation: row.relation, weight: Number(row.weight) || 1, source: row.source },
        })
      }
      // Subject anchor counts as a derived edge: memory → record.
      const self: any[] = await AiMemory.findAll({ where: { id: rest }, limit: 1 } as any).catch(() => [])
      const m = self[0]
      if (m && m.subjectModel && m.subjectId) {
        const toKey = `record:${m.subjectModel}:${m.subjectId}`
        const node = await this.materialiseNode(toKey)
        result.push({
          node,
          edge: { from: key, to: toKey, relation: 'subject_of', weight: 1, source: 'system' },
        })
      }
    }

    // Inbound: who points at this node?
    let backRefs: any[] = []
    if (kind === 'memory') {
      backRefs = await AiMemoryLink.findAll({ where: { toKind: 'memory', toRef: rest }, limit: 200 } as any).catch(() => [])
      // Also surface memories whose supersededBy points here.
      const supers: any[] = await AiMemory.findAll({ where: { supersededBy: rest }, limit: 50 } as any).catch(() => [])
      for (const s of supers) {
        const fromKey = `memory:${s.id}`
        const node = await this.materialiseNode(fromKey)
        result.push({
          node,
          edge: { from: fromKey, to: key, relation: 'supersedes', weight: 1, source: 'system' },
        })
      }
    } else if (kind === 'record') {
      // Composite "table:id" — graph stores "table:id" as the ref.
      backRefs = await AiMemoryLink.findAll({ where: { toKind: 'record', toRef: rest }, limit: 200 } as any).catch(() => [])
      // Memories anchored via subject pointer.
      const [table, id] = rest.split(':')
      if (table && id) {
        const subjects: any[] = await AiMemory.findAll({ where: { subjectModel: table, subjectId: id }, limit: 200 } as any).catch(() => [])
        for (const s of subjects) {
          const fromKey = `memory:${s.id}`
          const node = await this.materialiseNode(fromKey)
          result.push({
            node,
            edge: { from: fromKey, to: key, relation: 'subject_of', weight: 1, source: 'system' },
          })
        }
      }
    } else if (kind === 'tag' || kind === 'agent') {
      backRefs = await AiMemoryLink.findAll({ where: { toKind: kind, toRef: rest }, limit: 200 } as any).catch(() => [])
    }

    for (const row of backRefs) {
      if (relations && !relations.includes(row.relation)) continue
      const fromKey = `memory:${row.fromMemoryId}`
      const node = await this.materialiseNode(fromKey)
      result.push({
        node,
        edge: { from: fromKey, to: key, relation: row.relation, weight: Number(row.weight) || 1, source: row.source },
      })
    }

    return result
  }
}
