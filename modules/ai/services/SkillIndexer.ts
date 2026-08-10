import { db } from '@buildlish/core'
import { AiSkill } from '../models/AiSkill.model'

/**
 * SkillIndexer — keeps `knowledge_nodes` and `knowledge_links` in
 * lockstep with `ai_skills`.
 *
 * Every skill mutation funnels through here:
 *
 *   • create  — upsert a node of `type='skill'` with refId=skill.id
 *   • update  — refresh title/summary, re-evaluate `attachedNodes`
 *               by diffing against the current edge set
 *   • delete  — mark the node inactive (we keep it for lineage so
 *               version edges don't dangle)
 *
 * The module deliberately runs this from explicit call sites
 * rather than via BaseModel lifecycle hooks — the AI module
 * shouldn't take a hard dep on the knowledge module being loaded
 * at boot. We lazy-import the knowledge model only when invoked,
 * so workspaces that skip knowledge still work.
 */
export class SkillIndexer {
  /**
   * Mirror a skill row into the graph.
   *
   * Returns the node id (or null when the knowledge module isn't
   * loaded).
   */
  static async syncSkill(skillId: string): Promise<string | null> {
    let KnowledgeNode: any
    let KnowledgeLink: any
    try {
      // @ts-ignore — optional module dep
      const km = await import('@buildlish/module-knowledge')
      KnowledgeNode = (km as any).KnowledgeNode
      KnowledgeLink = (km as any).KnowledgeLink
    } catch {
      // Knowledge module not installed in this workspace — skills
      // still work, they just don't appear in the graph.
      return null
    }
    if (!KnowledgeNode || !KnowledgeLink) return null

    const skill: any = await (AiSkill as any).findById(skillId).catch(() => null)
    if (!skill) return null

    // Upsert node.
    const nodeKey = `skill:${skill.code}`
    const existing: any[] = await KnowledgeNode.findAll({
      where: { type: 'skill', key: nodeKey },
      limit: 1,
    }).catch(() => [])
    let node: any
    if (Array.isArray(existing) && existing.length > 0) {
      node = existing[0]
      await KnowledgeNode.update(node.id, {
        title: skill.name,
        summary: skill.description,
        refModel: 'ai_skills',
        refId: skill.id,
        isActive: !!skill.isActive,
      }).catch(() => null)
    } else {
      node = await KnowledgeNode.create({
        type: 'skill',
        key: nodeKey,
        title: skill.name,
        summary: skill.description,
        refModel: 'ai_skills',
        refId: skill.id,
        autoDerived: false,
        isActive: !!skill.isActive,
      })
    }
    if (!node) return null

    // Sync attached_to edges. We diff the declared set against the
    // current set of `attached_to`/source='auto' edges from this
    // node so manual user edges are preserved.
    await this.syncAttachedEdges(node.id, skill.attachedNodes ?? [])

    // Version lineage — `derived_from` edge to parent skill's node.
    if (skill.parentSkillId) {
      const parent: any[] = await KnowledgeNode.findAll({
        where: { refModel: 'ai_skills', refId: skill.parentSkillId },
        limit: 1,
      }).catch(() => [])
      if (Array.isArray(parent) && parent.length > 0) {
        await KnowledgeLink.create({
          fromNodeId: node.id,
          toNodeId: parent[0].id,
          edgeType: 'derived_from',
          source: 'auto',
          weight: 0.9,
        }).catch(() => null)
      }
    }

    return node.id
  }

  /**
   * Recompute skill stats from `ai_runs` rows.
   *
   * Called on every run completion via the post-hook. Uses a
   * single SQL aggregation so it stays cheap even at high run
   * volumes. Only looks at the last 1000 runs to keep the average
   * sensitive to recent behaviour — old failures shouldn't
   * permanently sink a skill that's since been fixed.
   */
  static async updateStatsFromRuns(skillCode: string): Promise<void> {
    try {
      const sql = `
        WITH recent AS (
          SELECT * FROM ai_runs
           WHERE skill_code = $1
           ORDER BY created_at DESC
           LIMIT 1000
        )
        SELECT
          COUNT(*)::int AS uc,
          COUNT(*) FILTER (WHERE status IN ('success','completed'))::int AS sc,
          COUNT(*) FILTER (WHERE status IN ('error','failed','cancelled'))::int AS fc,
          COALESCE(AVG(duration_ms),0)::int AS avg_dur,
          MAX(updated_at) AS last_used
        FROM recent
      `
      const res: any = await (db as any).query(sql, [skillCode]).catch(() => null)
      const row = res?.rows?.[0]
      if (!row) return
      await (AiSkill as any).update_by_code?.(skillCode, {
        usageCount: row.uc,
        successCount: row.sc,
        failureCount: row.fc,
        avgDurationMs: row.avg_dur,
        lastUsedAt: row.last_used,
      }).catch(() => null)
      // Fallback path: BaseModel doesn't have update_by_code in
      // older revisions, so do it the long way.
      const skill: any = (await (AiSkill as any).findAll({
        where: { code: skillCode }, limit: 1,
      }).catch(() => []))?.[0]
      if (skill) {
        await (AiSkill as any).update(skill.id, {
          usageCount: row.uc,
          successCount: row.sc,
          failureCount: row.fc,
          avgDurationMs: row.avg_dur,
          lastUsedAt: row.last_used,
        }).catch(() => null)
        // Bump the node score so the graph ranks fresh winners.
        try {
          // @ts-ignore — optional module dep
      const km = await import('@buildlish/module-knowledge')
          const node: any[] = await (km as any).KnowledgeNode.findAll({
            where: { refModel: 'ai_skills', refId: skill.id },
            limit: 1,
          }).catch(() => [])
          if (Array.isArray(node) && node.length > 0) {
            await (km as any).KnowledgeGraph.recomputeScore(node[0].id)
          }
        } catch { /* knowledge module absent */ }
      }
    } catch {
      /* tolerate */
    }
  }

  // ── Internals ───────────────────────────────────────────────

  private static async syncAttachedEdges(
    skillNodeId: string,
    nodeKeys: string[],
  ): Promise<void> {
    let KnowledgeNode: any
    let KnowledgeLink: any
    try {
      // @ts-ignore — optional module dep
      const km = await import('@buildlish/module-knowledge')
      KnowledgeNode = (km as any).KnowledgeNode
      KnowledgeLink = (km as any).KnowledgeLink
    } catch { return }
    if (!Array.isArray(nodeKeys)) return

    // Drop existing auto-attached edges from this skill.
    try {
      await (db as any).query(
        `DELETE FROM knowledge_links
          WHERE from_node_id = $1
            AND edge_type = 'attached_to'
            AND source IN ('auto','agent')`,
        [skillNodeId],
      )
    } catch { /* tolerate */ }

    // Resolve each key → node id and insert.
    for (const key of nodeKeys) {
      if (typeof key !== 'string') continue
      const idx = key.indexOf(':')
      if (idx < 0) continue
      const type = key.slice(0, idx)
      const k = key.slice(idx + 1)
      const target: any[] = await KnowledgeNode.findAll({
        where: { type, key: k },
        limit: 1,
      }).catch(() => [])
      if (Array.isArray(target) && target.length > 0) {
        await KnowledgeLink.create({
          fromNodeId: skillNodeId,
          toNodeId: target[0].id,
          edgeType: 'attached_to',
          source: 'auto',
          weight: 0.8,
        }).catch(() => null)
      }
    }
  }
}
