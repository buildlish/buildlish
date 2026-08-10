import { ToolRegistry } from '../ToolRegistry'
import { AiSkill } from '../../models/AiSkill.model'
import { SkillIndexer } from '../SkillIndexer'

/**
 * skill.* — Hermes-style progressive disclosure on top of the
 * knowledge graph.
 *
 * The LLM never enumerates all skills. Instead it:
 *
 *   1. skill.list(focal)         → 1-line summaries, ranked by
 *                                   (graph-distance × score).
 *                                   Cheap: ~3k tokens for ~30 skills.
 *   2. skill.view(code)          → full skill body + tools +
 *                                   references manifest.
 *   3. skill.view_reference(...) → sidecar file for a specific
 *                                   template / example.
 *
 * Plus self-edit tools:
 *
 *   4. skill.create(...)        → propose a new skill (approval-gated)
 *   5. skill.patch(...)         → targeted text replacement in body
 *                                  (bumps version, links derived_from)
 *   6. skill.deactivate(...)    → soft-disable
 *
 * Discovery uses `KnowledgeGraph.slice` so any skill attached to a
 * node within k-hops of the focal context shows up — that's how a
 * field-anchored skill bubbles up when the user is on a record
 * that contains the field, and how a relation skill bubbles up
 * when both endpoints are in the context window.
 */
export function registerSkillTools(): void {
  // ── skill.list ─────────────────────────────────────────────────
  ToolRegistry.register({
    name: 'skill.list',
    description:
      'List skills near a focal context, ranked by graph distance + success score. Call BEFORE skill.view. Pass `focal` as an array of node keys (`model:crm_leads`) or node ids. Cheap (~3k tokens for 30 skills).',
    inputSchema: {
      type: 'object',
      properties: {
        focal: {
          type: 'array',
          items: { type: 'string' },
          description: 'Node keys like `model:crm_leads`, `field:crm_leads.email`, or raw node ids.',
        },
        hops: { type: 'integer', default: 2, description: 'Graph hops to walk (1=tight, 3=wide).' },
        limit: { type: 'integer', default: 30 },
      },
    },
    async execute(args) {
      const km = await loadKnowledge()
      if (!km) return { ok: false, error: 'Knowledge module not loaded' }
      const focal = (Array.isArray(args.focal) ? args.focal : []).map((s) => String(s))
      const slice = await km.KnowledgeGraph.slice({
        focal: focal.length > 0
          ? focal.map((s) => parseNodeRef(s))
          : [{ type: 'workspace', key: 'workspace' }],
        hops: Number(args.hops) || 2,
        maxNodes: Math.min(Number(args.limit) || 30, 100),
        edgeTypes: ['attached_to', 'child_of', 'wiki_link', 'derived_from'],
      })
      // Extract skill nodes only.
      const skillNodes = slice.nodes.filter((n: any) => n.type === 'skill')
      const codes = skillNodes
        .map((n: any) => String(n.key).replace(/^skill:/, ''))
      // Hydrate from ai_skills so the LLM sees real summaries + tags.
      const hydrated = await Promise.all(
        codes.map(async (code) => {
          const rows: any[] = await (AiSkill as any).findAll({
            where: { code, isActive: true }, limit: 1,
          } as any).catch(() => [])
          return Array.isArray(rows) && rows.length > 0 ? rows[0] : null
        }),
      )
      const list = hydrated
        .filter((s): s is any => !!s)
        .map((s, i) => ({
          code: s.code,
          name: s.name,
          description: s.description,
          tools: s.tools,
          attachedNodes: s.attachedNodes,
          distance: skillNodes[i]?.distance ?? 99,
          score: skillNodes[i]?.score ?? 0,
          successRate: s.usageCount > 0 ? s.successCount / s.usageCount : null,
          version: s.version,
        }))
      return {
        ok: true,
        summary: `${list.length} skill${list.length === 1 ? '' : 's'} near focal`,
        data: { skills: list, focal },
      }
    },
  })

  // ── skill.view ─────────────────────────────────────────────────
  ToolRegistry.register({
    name: 'skill.view',
    description:
      'Load the full body of a skill by code. Returns systemPrompt + tools + references manifest. Use AFTER skill.list narrowed the choice. Costs whatever the skill body costs.',
    inputSchema: {
      type: 'object',
      properties: { code: { type: 'string' } },
      required: ['code'],
    },
    async execute(args) {
      const rows: any[] = await (AiSkill as any).findAll({
        where: { code: String(args.code), isActive: true }, limit: 1,
      } as any).catch(() => [])
      const skill = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
      if (!skill) return { ok: false, error: `Skill "${args.code}" not found` }
      return {
        ok: true,
        summary: `${skill.name}`,
        data: {
          code: skill.code,
          name: skill.name,
          description: skill.description,
          systemPrompt: skill.systemPrompt,
          tools: skill.tools,
          inputSchema: skill.inputSchema,
          attachedNodes: skill.attachedNodes,
          // Tool-result key stays as `references` so the LLM
          // sees the familiar verb, even though the DB column
          // is `referenceFiles` (reserved-word collision).
          references: skill.referenceFiles,
          requires: skill.requires,
          version: skill.version,
          stats: {
            usage: skill.usageCount,
            success: skill.successCount,
            failure: skill.failureCount,
            avgDurationMs: skill.avgDurationMs,
            avgVerdictScore: skill.avgVerdictScore,
          },
        },
      }
    },
  })

  // ── skill.view_reference ───────────────────────────────────────
  ToolRegistry.register({
    name: 'skill.view_reference',
    description:
      "Load a single sidecar reference file for a skill (template, example). Path comes from the skill's `references` array. Use when skill.view returned references and the LLM only needs one of them.",
    inputSchema: {
      type: 'object',
      properties: { code: { type: 'string' }, path: { type: 'string' } },
      required: ['code', 'path'],
    },
    async execute(args) {
      const rows: any[] = await (AiSkill as any).findAll({
        where: { code: String(args.code), isActive: true }, limit: 1,
      } as any).catch(() => [])
      const skill = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
      if (!skill) return { ok: false, error: `Skill "${args.code}" not found` }
      const refs: any[] = Array.isArray(skill.referenceFiles) ? skill.referenceFiles : []
      const ref = refs.find((r) => r?.path === args.path)
      if (!ref) return { ok: false, error: `Reference "${args.path}" not listed in skill.referenceFiles` }
      // For now references live in-row as { path, summary, content }.
      // File-system backed refs can come later.
      return {
        ok: true,
        summary: `${args.code}#${args.path}`,
        data: { path: ref.path, summary: ref.summary, content: ref.content ?? null },
      }
    },
  })

  // ── skill.create ───────────────────────────────────────────────
  ToolRegistry.register({
    name: 'skill.create',
    description:
      'Author a new skill, anchored to one or more graph nodes. Destructive — requires approval. Use when you discover a repeated pattern worth saving. The author is recorded as the calling agent.',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string' },
        name: { type: 'string' },
        description: { type: 'string' },
        systemPrompt: { type: 'string' },
        tools: { type: 'array', items: { type: 'string' } },
        attachedNodes: { type: 'array', items: { type: 'string' } },
        references: { type: 'array' },
        requires: { type: 'object' },
      },
      required: ['code', 'name', 'description', 'systemPrompt'],
    },
    requiresApproval: true,
    async execute(args, ctx) {
      try {
        const created: any = await (AiSkill as any).create({
          code: String(args.code),
          name: String(args.name),
          description: String(args.description),
          systemPrompt: String(args.systemPrompt),
          tools: Array.isArray(args.tools) ? args.tools : [],
          attachedNodes: Array.isArray(args.attachedNodes) ? args.attachedNodes : [],
          // Wire-name on the LLM-facing input is `references`;
          // DB column is `referenceFiles`.
          referenceFiles: Array.isArray(args.references) ? args.references : [],
          requires: args.requires ?? {},
          authorType: 'agent',
          authorRef: ctx?.identity?.userId ?? 'agent',
          isActive: true,
        })
        await SkillIndexer.syncSkill(created.id).catch(() => null)
        return {
          ok: true,
          summary: `Created skill ${created.code}`,
          data: { skill: { code: created.code, id: created.id } },
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })

  // ── skill.patch ────────────────────────────────────────────────
  ToolRegistry.register({
    name: 'skill.patch',
    description:
      "Targeted text replacement in a skill's systemPrompt. Bumps version + links derived_from. Token-efficient vs. rewriting the whole body. Destructive — requires approval. Provide `find` and `replace`; the change is rejected if `find` doesn't occur exactly once.",
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string' },
        find: { type: 'string' },
        replace: { type: 'string' },
        rationale: { type: 'string' },
      },
      required: ['code', 'find', 'replace'],
    },
    requiresApproval: true,
    async execute(args, ctx) {
      try {
        const rows: any[] = await (AiSkill as any).findAll({
          where: { code: String(args.code), isActive: true }, limit: 1,
        } as any).catch(() => [])
        const current = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
        if (!current) return { ok: false, error: `Skill "${args.code}" not found` }
        const body = String(current.systemPrompt ?? '')
        const find = String(args.find ?? '')
        if (!find) return { ok: false, error: 'find is required' }
        const occurrences = body.split(find).length - 1
        if (occurrences !== 1) {
          return { ok: false, error: `find must occur exactly once (found ${occurrences})` }
        }
        const newBody = body.replace(find, String(args.replace ?? ''))
        // Create a new skill row as v(n+1) for lineage; deactivate
        // the prior. The new row gets parentSkillId = old.id, so
        // derived_from edge will be created by the indexer.
        const newSkill: any = await (AiSkill as any).create({
          code: `${current.code}-v${(current.version ?? 1) + 1}`,
          name: current.name,
          description: current.description,
          systemPrompt: newBody,
          tools: current.tools,
          inputSchema: current.inputSchema,
          attachedNodes: current.attachedNodes,
          referenceFiles: current.referenceFiles,
          requires: current.requires,
          version: (current.version ?? 1) + 1,
          parentSkillId: current.id,
          authorType: 'agent',
          authorRef: ctx?.identity?.userId ?? 'agent',
          isActive: true,
        })
        await (AiSkill as any).update(current.id, { isActive: false })
        await SkillIndexer.syncSkill(newSkill.id).catch(() => null)
        return {
          ok: true,
          summary: `Patched ${current.code} → v${newSkill.version}`,
          data: { newCode: newSkill.code, version: newSkill.version, rationale: args.rationale },
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })

  // ── skill.deactivate ───────────────────────────────────────────
  ToolRegistry.register({
    name: 'skill.deactivate',
    description:
      'Soft-disable a skill — hides it from discovery but keeps lineage. Use when a pattern stops working. Destructive — requires approval.',
    inputSchema: {
      type: 'object',
      properties: { code: { type: 'string' }, reason: { type: 'string' } },
      required: ['code'],
    },
    requiresApproval: true,
    async execute(args) {
      const rows: any[] = await (AiSkill as any).findAll({
        where: { code: String(args.code) }, limit: 1,
      } as any).catch(() => [])
      const skill = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
      if (!skill) return { ok: false, error: `Skill "${args.code}" not found` }
      await (AiSkill as any).update(skill.id, { isActive: false })
      await SkillIndexer.syncSkill(skill.id).catch(() => null)
      return { ok: true, summary: `Deactivated ${args.code}`, data: { code: args.code, reason: args.reason } }
    },
  })
}

// ── helpers ────────────────────────────────────────────────────────

async function loadKnowledge(): Promise<any | null> {
  // @ts-ignore — optional module dep
  try { return await import('@buildlish/module-knowledge') } catch { return null }
}

function parseNodeRef(raw: string): { type: string; key: string } | string {
  if (raw.length > 20 && raw.includes('-')) return raw  // uuid
  const idx = raw.indexOf(':')
  if (idx < 0) return { type: 'entry', key: raw }
  return { type: raw.slice(0, idx), key: raw.slice(idx + 1) }
}
