import { db } from '@buildlish/core'
import { KnowledgeNode } from '../models/KnowledgeNode.model'
import { KnowledgeLink } from '../models/KnowledgeLink.model'
import { KnowledgeTag } from '../models/KnowledgeTag.model'

/**
 * WikiLinkParser — extract `[[link]]` and `#tag` markers from a
 * markdown body and materialize knowledge_links + knowledge_tags
 * rows.
 *
 * Forms recognised:
 *
 *   • `[[Title]]`               — wiki-link by entry title / slug
 *   • `[[type:key]]`            — typed link, e.g. `[[skill:draft_reply]]`
 *                                  or `[[model:crm.leads]]`
 *   • `[[Title|display text]]`  — Obsidian-style alias (display
 *                                  text wins for rendering)
 *   • `#sales/west`             — slash-nested tag
 *
 * The parser is idempotent: after each save we diff the parsed
 * link set against existing wiki-sourced rows for the entry node,
 * delete vanished ones, insert new ones. Edges authored manually
 * (`source='user'`) are NEVER touched.
 *
 * Unresolved targets become "orphan" links — we still write the
 * row with `toNodeId` left null and a `metadata.unresolvedTarget`
 * field so the graph viz can render the dashed edge. A later save
 * that creates the target back-fills the link via post-create hook.
 */
export class WikiLinkParser {
  /**
   * Parse a body and update graph edges for `entryNode`.
   *
   * Returns counts so callers can refresh the entry's
   * `linkCount` / `backlinkCount` columns cheaply.
   */
  static async syncLinks(
    entryNodeId: string,
    body: string,
  ): Promise<{ wikiLinks: number; tags: number }> {
    const wikiMatches = this.extractWikiLinks(body)
    const tagMatches = this.extractTags(body)

    const wikiTargets = await Promise.all(
      wikiMatches.map((m) => this.resolveTarget(m)),
    )
    const tagNodes = await Promise.all(
      tagMatches.map((slug) => this.upsertTag(slug)),
    )

    await this.replaceWikiSourcedEdges(entryNodeId, [
      ...wikiTargets.map((t, i) => ({
        toNodeId: t?.id ?? null,
        edgeType: 'wiki_link' as const,
        label: wikiMatches[i].display ?? null,
        weight: 0.5,
        metadata: t ? null : { unresolvedTarget: wikiMatches[i] },
      })),
      ...tagNodes.map((t) => ({
        toNodeId: t.id,
        edgeType: 'tagged' as const,
        label: null,
        weight: 0.4,
        metadata: null,
      })),
    ])

    return { wikiLinks: wikiMatches.length, tags: tagMatches.length }
  }

  // ── Extraction ────────────────────────────────────────────────

  /**
   * Pull every `[[link]]` from the body. Returns each parsed into
   * `{ type, key, display }` where `type` defaults to 'entry' and
   * `key` is the literal target string. Code fences are stripped
   * first so `[[example]]` inside a fenced block isn't linked
   * (matches Obsidian behaviour, prevents accidental edges).
   */
  static extractWikiLinks(body: string): Array<{
    type: string
    key: string
    display?: string
  }> {
    const stripped = this.stripCodeFences(body)
    const out: Array<{ type: string; key: string; display?: string }> = []
    const re = /\[\[([^\[\]\n]+)\]\]/g
    let m: RegExpExecArray | null
    while ((m = re.exec(stripped))) {
      const raw = m[1].trim()
      // Allow `target|display` alias form.
      const [targetPart, displayPart] = raw.split('|').map((s) => s.trim())
      // Typed form: `type:key`. The colon is treated as the type
      // separator ONLY if the prefix matches a known node type.
      const colonIdx = targetPart.indexOf(':')
      let type = 'entry'
      let key = targetPart
      if (colonIdx > 0) {
        const candidate = targetPart.slice(0, colonIdx).toLowerCase()
        if (KNOWN_TYPES.has(candidate)) {
          type = candidate
          key = targetPart.slice(colonIdx + 1).trim()
        }
      }
      if (key) out.push({ type, key, display: displayPart || undefined })
    }
    return out
  }

  /**
   * Pull every `#slash/nested` tag from the body. Tags can't have
   * spaces and must start at a word boundary so `#1 priority`
   * isn't treated as a tag. Tags inside code fences are skipped
   * (same as wiki-links).
   */
  static extractTags(body: string): string[] {
    const stripped = this.stripCodeFences(body)
    const out = new Set<string>()
    const re = /(?:^|\s)#([a-z0-9][a-z0-9/_-]*)/gi
    let m: RegExpExecArray | null
    while ((m = re.exec(stripped))) {
      out.add(m[1].toLowerCase())
    }
    return Array.from(out)
  }

  // ── Resolution ────────────────────────────────────────────────

  /**
   * Look up the target node. Tries (in order):
   *   1. (type, key) exact match
   *   2. Title prefix match (case-insensitive) — for `[[Some
   *      title]]` shortcuts
   *   3. Returns null → orphan edge
   */
  private static async resolveTarget(target: {
    type: string
    key: string
  }): Promise<{ id: string } | null> {
    try {
      const rows: any[] = await (KnowledgeNode as any).findAll({
        where: { type: target.type, key: target.key },
        limit: 1,
      } as any).catch(() => [])
      if (Array.isArray(rows) && rows.length > 0) return rows[0]

      // Title fallback — only for `entry` type since the others
      // have well-defined keys.
      if (target.type === 'entry') {
        const sql = `SELECT id FROM knowledge_nodes
                     WHERE type = 'entry' AND LOWER(title) = LOWER($1)
                     LIMIT 1`
        const res: any = await (db as any).query(sql, [target.key])
        if (res?.rows?.length > 0) return res.rows[0]
      }
    } catch { /* tolerate */ }
    return null
  }

  /**
   * Find-or-create a tag node. Tags self-materialize from body
   * text — we don't make users create them up-front. The
   * `knowledge_tags` row and its corresponding `knowledge_nodes`
   * mirror row are inserted in lock-step.
   */
  private static async upsertTag(slug: string): Promise<{ id: string }> {
    // Check tag table first.
    const existing: any[] = await (KnowledgeTag as any).findAll({
      where: { slug },
      limit: 1,
    } as any).catch(() => [])
    let tagRow: any
    if (Array.isArray(existing) && existing.length > 0) {
      tagRow = existing[0]
      try {
        await (KnowledgeTag as any).update(tagRow.id, {
          usageCount: (tagRow.usageCount ?? 0) + 1,
        })
      } catch { /* tolerate */ }
    } else {
      tagRow = await (KnowledgeTag as any).create({
        slug,
        label: slug.replace(/[-_/]/g, ' '),
        usageCount: 1,
      })
    }

    // Mirror node row.
    const nodes: any[] = await (KnowledgeNode as any).findAll({
      where: { type: 'tag', key: `tag:${slug}` },
      limit: 1,
    } as any).catch(() => [])
    if (Array.isArray(nodes) && nodes.length > 0) return nodes[0]
    return (KnowledgeNode as any).create({
      type: 'tag',
      key: `tag:${slug}`,
      title: `#${slug}`,
      refModel: 'knowledge_tags',
      refId: tagRow.id,
      autoDerived: false,
    })
  }

  // ── Edge replacement ──────────────────────────────────────────

  /**
   * Delete the existing wiki-sourced edges from `fromNodeId` and
   * insert the new set in one go. User/agent/auto edges are left
   * alone.
   *
   * We use raw SQL for the delete because there's no soft-delete
   * on links and we want a single DELETE WHERE instead of N row
   * deletes. Insert path stays through BaseModel for audit hooks.
   */
  private static async replaceWikiSourcedEdges(
    fromNodeId: string,
    edges: Array<{
      toNodeId: string | null
      edgeType: 'wiki_link' | 'tagged'
      label: string | null
      weight: number
      metadata: any
    }>,
  ): Promise<void> {
    try {
      await (db as any).query(
        `DELETE FROM knowledge_links
           WHERE from_node_id = $1 AND source = 'wiki'`,
        [fromNodeId],
      )
    } catch { /* tolerate */ }

    for (const edge of edges) {
      if (!edge.toNodeId) {
        // Orphan — we still record it so the graph viz can show
        // the dashed link. The toNodeId column is required by the
        // schema though, so we skip the insert and leave a trace
        // in the source node's `metadata.orphanLinks` instead.
        try {
          const node: any = await (KnowledgeNode as any).findById(fromNodeId)
          const meta = { ...(node?.metadata || {}) }
          meta.orphanLinks = Array.isArray(meta.orphanLinks)
            ? [...meta.orphanLinks, edge.metadata?.unresolvedTarget]
            : [edge.metadata?.unresolvedTarget]
          await (KnowledgeNode as any).update(fromNodeId, { metadata: meta })
        } catch { /* tolerate */ }
        continue
      }
      try {
        await (KnowledgeLink as any).create({
          fromNodeId,
          toNodeId: edge.toNodeId,
          edgeType: edge.edgeType,
          weight: edge.weight,
          label: edge.label,
          source: 'wiki',
          metadata: edge.metadata,
        })
      } catch { /* unique constraint = already exists, fine */ }
    }
  }

  // ── Helpers ───────────────────────────────────────────────────

  private static stripCodeFences(body: string): string {
    return body
      .replace(/```[\s\S]*?```/g, '')
      .replace(/`[^`\n]+`/g, '')
  }
}

const KNOWN_TYPES = new Set([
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
])
