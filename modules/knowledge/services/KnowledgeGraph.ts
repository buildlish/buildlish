import { db } from '@buildlish/core'
import { KnowledgeNode } from '../models/KnowledgeNode.model'
import { KnowledgeLink } from '../models/KnowledgeLink.model'

/**
 * KnowledgeGraph — read-side traversal service.
 *
 * The AI doesn't call `read.list('knowledge_nodes')` every turn.
 * It calls a single `graph.slice(focal, hops, k)` that returns a
 * pre-ranked sub-graph it can fold straight into the prompt:
 *
 *   • Local neighbourhood (k-hop BFS from one or more focal nodes)
 *   • Ranked by composite score = node.score × graph-distance decay
 *     × edge-weight aggregation
 *   • Capped at `k` nodes so even a hub-heavy slice fits the budget
 *   • Returns edges trimmed to those WHOSE BOTH endpoints survived
 *     the cap, so the slice is internally consistent
 *
 * Three flavours of "what's near here?" the AI uses:
 *
 *   slice()       — k-hop neighbourhood, default agent-context shape
 *   related()     — flat list ranked by distance (no edge structure)
 *   suggestPath() — shortest path between two nodes (for "how do we
 *                   get from this lead to that policy?")
 *
 * The service is fully read-only. Writes go through the relevant
 * model's create/update — the graph is a projection, never the
 * source.
 */
export interface GraphSliceNode {
  id: string
  type: string
  key: string
  title: string | null
  summary: string | null
  refModel: string | null
  refId: string | null
  score: number
  distance: number  // hops from the nearest focal node
}

export interface GraphSliceEdge {
  fromNodeId: string
  toNodeId: string
  edgeType: string
  weight: number
  label?: string | null
}

export interface GraphSlice {
  focal: Array<{ id: string; key: string; type: string }>
  nodes: GraphSliceNode[]
  edges: GraphSliceEdge[]
  /** Compact markdown the AI can paste verbatim into its prompt. */
  rendered: string
}

export class KnowledgeGraph {
  /**
   * Walk `hops` levels out from each focal node, returning the
   * top-`maxNodes` neighbourhood ranked by composite relevance.
   *
   * Focal lookup accepts either node ids OR `(type, key)` so the
   * caller doesn't need to resolve schema nodes first.
   */
  static async slice(opts: {
    focal: Array<string | { type: string; key: string }>
    hops?: number
    maxNodes?: number
    /** Edge type filter — e.g. exclude `tagged` for a denser slice. */
    edgeTypes?: string[]
    /** Score floor — drops noise nodes below this composite score. */
    minScore?: number
  }): Promise<GraphSlice> {
    const hops = clamp(opts.hops ?? 2, 1, 4)
    const maxNodes = clamp(opts.maxNodes ?? 30, 1, 200)
    const edgeTypeFilter = (opts.edgeTypes && opts.edgeTypes.length > 0)
      ? opts.edgeTypes
      : null

    const focalIds = await this.resolveFocalIds(opts.focal)
    if (focalIds.length === 0) {
      return { focal: [], nodes: [], edges: [], rendered: '' }
    }

    // BFS in SQL. `knowledge_links` are walked bidirectionally for
    // discovery; the distance map records the shortest path.
    const distanceMap = new Map<string, number>()
    for (const id of focalIds) distanceMap.set(id, 0)

    let frontier = new Set(focalIds)
    for (let d = 1; d <= hops; d++) {
      if (frontier.size === 0) break
      const fronts = Array.from(frontier)
      const rows: any[] = await this.fetchNeighbors(fronts, edgeTypeFilter)
      const next = new Set<string>()
      for (const row of rows) {
        for (const neighborId of [row.from_node_id, row.to_node_id]) {
          if (!neighborId) continue
          if (!distanceMap.has(neighborId)) {
            distanceMap.set(neighborId, d)
            next.add(neighborId)
          }
        }
      }
      frontier = next
    }

    const allIds = Array.from(distanceMap.keys())
    const nodes = await this.fetchNodes(allIds)
    const focalSet = new Set(focalIds)

    // Composite rank = score × distance decay.
    const ranked = nodes
      .map((n) => {
        const distance = distanceMap.get(n.id) ?? hops
        const decay = 1 / (1 + distance)
        const composite = (n.score ?? 0) * 0.6 + decay
        return { node: n, distance, composite }
      })
      .filter((r) => focalSet.has(r.node.id) || (r.node.score ?? 0) >= (opts.minScore ?? -Infinity))
      .sort((a, b) => {
        // Focal nodes always first.
        if (focalSet.has(a.node.id) && !focalSet.has(b.node.id)) return -1
        if (!focalSet.has(a.node.id) && focalSet.has(b.node.id)) return 1
        return b.composite - a.composite
      })
      .slice(0, maxNodes)

    const survivingIds = new Set(ranked.map((r) => r.node.id))
    const edges = (await this.fetchEdges(Array.from(survivingIds), edgeTypeFilter))
      .filter((e) => survivingIds.has(e.fromNodeId) && survivingIds.has(e.toNodeId))

    const sliceNodes: GraphSliceNode[] = ranked.map((r) => ({
      id: r.node.id,
      type: r.node.type,
      key: r.node.key,
      title: r.node.title,
      summary: r.node.summary,
      refModel: r.node.refModel,
      refId: r.node.refId,
      score: r.node.score ?? 0,
      distance: r.distance,
    }))

    return {
      focal: nodes
        .filter((n) => focalSet.has(n.id))
        .map((n) => ({ id: n.id, key: n.key, type: n.type })),
      nodes: sliceNodes,
      edges,
      rendered: this.renderForPrompt(sliceNodes, edges),
    }
  }

  /**
   * Flat ranked list — the AI calls this when it doesn't need the
   * edge structure and just wants "the 10 most relevant nodes
   * around here". Cheaper than slice() for tight context budgets.
   */
  static async related(opts: {
    focal: Array<string | { type: string; key: string }>
    limit?: number
    types?: string[]
  }): Promise<GraphSliceNode[]> {
    const slice = await this.slice({
      focal: opts.focal,
      hops: 2,
      maxNodes: clamp(opts.limit ?? 10, 1, 100),
    })
    let list = slice.nodes
    if (opts.types && opts.types.length > 0) {
      const set = new Set(opts.types)
      list = list.filter((n) => set.has(n.type))
    }
    return list
  }

  /**
   * Shortest path between two nodes — the AI uses this when a
   * user asks "how is X related to Y?". Capped at 6 hops to
   * prevent blowups on disconnected components.
   */
  static async suggestPath(opts: {
    from: string | { type: string; key: string }
    to: string | { type: string; key: string }
    maxHops?: number
  }): Promise<GraphSliceNode[] | null> {
    const [fromId] = await this.resolveFocalIds([opts.from])
    const [toId] = await this.resolveFocalIds([opts.to])
    if (!fromId || !toId) return null
    const maxHops = clamp(opts.maxHops ?? 6, 1, 8)

    // Plain BFS with parent pointers. The graph is small enough
    // per-tenant that we don't need pgraph or anything fancy.
    const parent = new Map<string, string | null>()
    parent.set(fromId, null)
    let frontier: string[] = [fromId]
    let found = false

    for (let d = 1; d <= maxHops && !found; d++) {
      const next: string[] = []
      const rows: any[] = await this.fetchNeighbors(frontier, null)
      for (const row of rows) {
        for (const [parentId, neighborId] of [
          [row.from_node_id, row.to_node_id],
          [row.to_node_id, row.from_node_id],
        ] as Array<[string, string]>) {
          if (!neighborId || parent.has(neighborId)) continue
          parent.set(neighborId, parentId)
          if (neighborId === toId) { found = true; break }
          next.push(neighborId)
        }
        if (found) break
      }
      frontier = next
    }

    if (!found) return null
    const path: string[] = []
    let cur: string | null = toId
    while (cur) { path.unshift(cur); cur = parent.get(cur) ?? null }
    const nodes = await this.fetchNodes(path)
    const order = new Map(path.map((id, i) => [id, i]))
    return nodes
      .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
      .map((n, i) => ({
        id: n.id,
        type: n.type,
        key: n.key,
        title: n.title,
        summary: n.summary,
        refModel: n.refModel,
        refId: n.refId,
        score: n.score ?? 0,
        distance: i,
      }))
  }

  /**
   * Recompute a node's composite score. Called after any mutation
   * that changes its incoming-edge profile (entry saved, skill
   * stats updated, report generated).
   *
   * Formula:
   *   score = log(1 + backlinkCount) × 0.4
   *         + min(1, usageSignal) × 0.4
   *         + pinnedBoost × 0.2
   *
   * `usageSignal` comes from the refModel: for skills it's the
   * AiSkill.successRate, for entries it's the link-count, for
   * playbooks it's the success ratio. Defaults to 0 when no
   * signal is available.
   */
  static async recomputeScore(nodeId: string): Promise<number> {
    try {
      const node: any = await (KnowledgeNode as any).findById(nodeId)
      if (!node) return 0
      const inboundSql = `SELECT COUNT(*)::int AS n FROM knowledge_links WHERE to_node_id = $1`
      const inboundRes: any = await (db as any).query(inboundSql, [nodeId]).catch(() => null)
      const backlinks = inboundRes?.rows?.[0]?.n ?? 0
      const usageSignal = await this.usageSignal(node)
      const pinned = !!node?.metadata?.pinned ? 1 : 0
      const score = (Math.log(1 + backlinks) / Math.log(20)) * 0.4
                  + Math.min(1, usageSignal) * 0.4
                  + pinned * 0.2
      const clamped = clamp01(score)
      try { await (KnowledgeNode as any).update(nodeId, { score: clamped }) } catch { /* tolerate */ }
      return clamped
    } catch {
      return 0
    }
  }

  // ── Internals ────────────────────────────────────────────────

  private static async resolveFocalIds(
    focal: Array<string | { type: string; key: string }>,
  ): Promise<string[]> {
    const ids: string[] = []
    for (const f of focal) {
      if (typeof f === 'string') {
        if (f.length > 8 && f.includes('-')) {
          // Looks like a UUID.
          ids.push(f)
        } else {
          // Try `type:key` form.
          const idx = f.indexOf(':')
          if (idx > 0) {
            const node = await this.lookupByKey(f.slice(0, idx), f.slice(idx + 1))
            if (node) ids.push(node.id)
          }
        }
      } else {
        const node = await this.lookupByKey(f.type, f.key)
        if (node) ids.push(node.id)
      }
    }
    return Array.from(new Set(ids))
  }

  private static async lookupByKey(type: string, key: string): Promise<any | null> {
    const rows: any[] = await (KnowledgeNode as any).findAll({
      where: { type, key },
      limit: 1,
    } as any).catch(() => [])
    return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
  }

  private static async fetchNeighbors(ids: string[], edgeTypes: string[] | null): Promise<any[]> {
    if (ids.length === 0) return []
    const placeholders = ids.map((_, i) => `$${i + 1}`).join(',')
    let sql = `SELECT from_node_id, to_node_id, edge_type, weight, label
                 FROM knowledge_links
                WHERE (from_node_id IN (${placeholders}) OR to_node_id IN (${placeholders}))`
    const params = [...ids, ...ids]
    if (edgeTypes) {
      const start = params.length
      const ph = edgeTypes.map((_, i) => `$${start + i + 1}`).join(',')
      sql += ` AND edge_type IN (${ph})`
      params.push(...edgeTypes)
    }
    sql += ' LIMIT 1000'
    const res: any = await (db as any).query(sql, params).catch(() => null)
    return res?.rows ?? []
  }

  private static async fetchEdges(ids: string[], edgeTypes: string[] | null): Promise<GraphSliceEdge[]> {
    if (ids.length === 0) return []
    const placeholders = ids.map((_, i) => `$${i + 1}`).join(',')
    let sql = `SELECT from_node_id AS "fromNodeId", to_node_id AS "toNodeId",
                       edge_type AS "edgeType", weight, label
                  FROM knowledge_links
                 WHERE from_node_id IN (${placeholders}) AND to_node_id IN (${placeholders})`
    const params = [...ids]
    if (edgeTypes) {
      const start = params.length
      const ph = edgeTypes.map((_, i) => `$${start + i + 1}`).join(',')
      sql += ` AND edge_type IN (${ph})`
      params.push(...edgeTypes)
    }
    sql += ' LIMIT 2000'
    const res: any = await (db as any).query(sql, params).catch(() => null)
    return res?.rows ?? []
  }

  private static async fetchNodes(ids: string[]): Promise<any[]> {
    if (ids.length === 0) return []
    const placeholders = ids.map((_, i) => `$${i + 1}`).join(',')
    const sql = `SELECT id, type, key, title, summary,
                        ref_model AS "refModel", ref_id AS "refId",
                        score, metadata
                   FROM knowledge_nodes
                  WHERE id IN (${placeholders})`
    const res: any = await (db as any).query(sql, ids).catch(() => null)
    return res?.rows ?? []
  }

  private static async usageSignal(node: any): Promise<number> {
    if (!node?.refModel || !node?.refId) return 0
    try {
      if (node.refModel === 'ai_skills') {
        const res: any = await (db as any).query(
          `SELECT usage_count AS uc, success_count AS sc
             FROM ai_skills WHERE id = $1`,
          [node.refId],
        ).catch(() => null)
        const row = res?.rows?.[0]
        if (!row) return 0
        return row.uc > 0 ? row.sc / row.uc : 0
      }
      if (node.refModel === 'knowledge_playbooks') {
        const res: any = await (db as any).query(
          `SELECT invocation_count AS uc, success_count AS sc
             FROM knowledge_playbooks WHERE id = $1`,
          [node.refId],
        ).catch(() => null)
        const row = res?.rows?.[0]
        if (!row) return 0
        return row.uc > 0 ? row.sc / row.uc : 0
      }
    } catch { /* tolerate */ }
    return 0
  }

  /**
   * Render a graph slice as compact markdown the LLM can absorb
   * without confusion. Format:
   *
   *   ## Knowledge graph (3-hop slice, 12 nodes)
   *   - **field:crm.leads.email** — Lead's primary email address.
   *     (1 hop, score 0.42)
   *   - **skill:draft_reply** — Draft a polite outbound message.
   *     (2 hops, score 0.71)
   *
   * Edges are summarized at the bottom so the LLM understands the
   * topology without flooding it with `(from, to, edge)` triples.
   */
  private static renderForPrompt(nodes: GraphSliceNode[], edges: GraphSliceEdge[]): string {
    if (nodes.length === 0) return ''
    const lines: string[] = []
    lines.push(`## Knowledge graph (${nodes.length} nodes, ${edges.length} edges)`)
    for (const n of nodes.slice(0, 30)) {
      const title = n.title || n.key
      const summary = n.summary ? ` — ${n.summary}` : ''
      lines.push(`- **${n.type}:${n.key}** ${title}${summary}` +
        ` _(${n.distance === 0 ? 'focal' : `${n.distance} hop${n.distance === 1 ? '' : 's'}`}, score ${n.score.toFixed(2)})_`)
    }
    if (edges.length > 0 && edges.length <= 20) {
      lines.push('')
      lines.push('Edges:')
      const idToKey = new Map(nodes.map((n) => [n.id, `${n.type}:${n.key}`]))
      for (const e of edges) {
        const f = idToKey.get(e.fromNodeId)
        const t = idToKey.get(e.toNodeId)
        if (f && t) lines.push(`- ${f} —[${e.edgeType}]→ ${t}`)
      }
    }
    return lines.join('\n')
  }
}

function clamp(n: number, min: number, max: number): number {
  if (Number.isNaN(n)) return min
  return Math.max(min, Math.min(max, n))
}
function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0
  return Math.max(0, Math.min(1, n))
}
