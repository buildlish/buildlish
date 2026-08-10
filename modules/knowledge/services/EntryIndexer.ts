import { KnowledgeNode } from '../models/KnowledgeNode.model'
import { KnowledgeEntry } from '../models/KnowledgeEntry.model'
import { KnowledgeStrategy } from '../models/KnowledgeStrategy.model'
import { KnowledgePlaybook } from '../models/KnowledgePlaybook.model'
import { KnowledgeReport } from '../models/KnowledgeReport.model'
import { WikiLinkParser } from './WikiLinkParser'
import { KnowledgeGraph } from './KnowledgeGraph'

/**
 * EntryIndexer — keeps `knowledge_nodes` in lockstep with first-
 * class records (entries, strategies, playbooks, reports) and
 * runs the wiki-link parser on every save.
 *
 * Called from each model's `afterCreate` / `afterUpdate` lifecycle
 * hook. The flow is always:
 *
 *   1. Find-or-create the mirror node row
 *   2. Update node metadata: title, summary, slug-derived key
 *   3. Parse body → sync edges
 *   4. Recompute the node's composite score
 *   5. Recompute scores for newly-linked targets (their backlink
 *      count changed)
 *
 * Idempotent — running it twice on the same row produces the
 * same node and the same edge set.
 */
export class EntryIndexer {
  /** Index an entry. Returns the mirror node id. */
  static async indexEntry(entryId: string): Promise<string | null> {
    const entry: any = await (KnowledgeEntry as any).findById(entryId).catch(() => null)
    if (!entry) return null
    const node = await this.upsertNode({
      type: 'entry',
      key: `entry:${entry.slug || entry.id}`,
      title: entry.title,
      summary: entry.excerpt || stripMarkdown(entry.body || '', 200),
      refModel: 'knowledge_entries',
      refId: entry.id,
    })
    if (!node) return null

    const { wikiLinks } = await WikiLinkParser.syncLinks(node.id, entry.body || '')

    try {
      await (KnowledgeEntry as any).update(entry.id, {
        linkCount: wikiLinks,
        excerpt: stripMarkdown(entry.body || '', 280),
      })
    } catch { /* tolerate */ }

    await KnowledgeGraph.recomputeScore(node.id).catch(() => 0)
    return node.id
  }

  /** Index a strategy. Same shape as entry indexing. */
  static async indexStrategy(strategyId: string): Promise<string | null> {
    const s: any = await (KnowledgeStrategy as any).findById(strategyId).catch(() => null)
    if (!s) return null
    const node = await this.upsertNode({
      type: 'strategy',
      key: `strategy:${s.slug || s.id}`,
      title: s.name,
      summary: s.summary || s.goal,
      refModel: 'knowledge_strategies',
      refId: s.id,
    })
    if (!node) return null
    // Strategies don't have body-text wiki links; their relations
    // live in `playbookIds`. We materialise those as
    // `responds_to` edges.
    if (Array.isArray(s.playbookIds)) {
      await this.linkRefList(node.id, 'knowledge_playbooks', s.playbookIds, 'responds_to')
    }
    await KnowledgeGraph.recomputeScore(node.id).catch(() => 0)
    return node.id
  }

  static async indexPlaybook(playbookId: string): Promise<string | null> {
    const p: any = await (KnowledgePlaybook as any).findById(playbookId).catch(() => null)
    if (!p) return null
    const node = await this.upsertNode({
      type: 'playbook',
      key: `playbook:${p.slug || p.id}`,
      title: p.name,
      summary: p.description,
      refModel: 'knowledge_playbooks',
      refId: p.id,
    })
    if (!node) return null
    await KnowledgeGraph.recomputeScore(node.id).catch(() => 0)
    return node.id
  }

  static async indexReport(reportId: string): Promise<string | null> {
    const r: any = await (KnowledgeReport as any).findById(reportId).catch(() => null)
    if (!r) return null
    const node = await this.upsertNode({
      type: 'report',
      key: `report:${r.slug || r.id}`,
      title: r.title,
      summary: r.summary || stripMarkdown(r.body || '', 200),
      refModel: 'knowledge_reports',
      refId: r.id,
    })
    if (!node) return null
    // Reports cite their grounding nodes as `derived_from` edges.
    if (Array.isArray(r.groundedNodeIds)) {
      await this.linkNodeList(node.id, r.groundedNodeIds, 'derived_from')
    }
    // Wiki links inside the report body too.
    if (r.body) await WikiLinkParser.syncLinks(node.id, r.body)
    await KnowledgeGraph.recomputeScore(node.id).catch(() => 0)
    return node.id
  }

  // ── Internals ────────────────────────────────────────────────

  private static async upsertNode(spec: {
    type: string
    key: string
    title?: string
    summary?: string
    refModel?: string
    refId?: string
  }): Promise<any | null> {
    try {
      const existing: any[] = await (KnowledgeNode as any).findAll({
        where: { type: spec.type, key: spec.key },
        limit: 1,
      } as any).catch(() => [])
      if (Array.isArray(existing) && existing.length > 0) {
        const node = existing[0]
        await (KnowledgeNode as any).update(node.id, {
          title: spec.title,
          summary: spec.summary,
          refModel: spec.refModel,
          refId: spec.refId,
        })
        return { ...node, ...spec }
      }
      return await (KnowledgeNode as any).create({
        type: spec.type,
        key: spec.key,
        title: spec.title,
        summary: spec.summary,
        refModel: spec.refModel,
        refId: spec.refId,
        autoDerived: false,
      })
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[EntryIndexer] upsertNode failed:', err)
      return null
    }
  }

  /**
   * Link a node to the nodes that mirror a list of first-class row
   * ids. Used by `strategy.playbookIds` and `report.groundedNodeIds`.
   * Edges are deduped by `(from, to, edgeType)` thanks to the
   * unique index on the link table.
   */
  private static async linkRefList(
    fromNodeId: string,
    refModel: string,
    refIds: string[],
    edgeType: string,
  ): Promise<void> {
    if (!Array.isArray(refIds) || refIds.length === 0) return
    for (const refId of refIds) {
      const target: any[] = await (KnowledgeNode as any).findAll({
        where: { refModel, refId },
        limit: 1,
      } as any).catch(() => [])
      if (Array.isArray(target) && target.length > 0) {
        const { KnowledgeLink } = await import('../models/KnowledgeLink.model')
        await (KnowledgeLink as any).create({
          fromNodeId,
          toNodeId: target[0].id,
          edgeType,
          source: 'auto',
          weight: 0.7,
        }).catch(() => null)
      }
    }
  }

  private static async linkNodeList(
    fromNodeId: string,
    toNodeIds: string[],
    edgeType: string,
  ): Promise<void> {
    if (!Array.isArray(toNodeIds) || toNodeIds.length === 0) return
    const { KnowledgeLink } = await import('../models/KnowledgeLink.model')
    for (const toNodeId of toNodeIds) {
      await (KnowledgeLink as any).create({
        fromNodeId,
        toNodeId,
        edgeType,
        source: 'auto',
        weight: 0.7,
      }).catch(() => null)
    }
  }
}

function stripMarkdown(body: string, max: number): string {
  const text = body
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]+`/g, '')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/[#*_>~`]/g, '')
    .replace(/\n+/g, ' ')
    .trim()
  return text.length > max ? text.slice(0, max - 1) + '…' : text
}
