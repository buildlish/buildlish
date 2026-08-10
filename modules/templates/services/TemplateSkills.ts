/**
 * Yahya skills + tools for the Templates module — lets the AI
 * author, install, and inspect business templates programmatically.
 *
 * Registered into ToolRegistry on module init so they appear in
 * the AssistantPanel's tool catalog and the agent can call them
 * directly. The skills also get seeded into ai_skills + indexed
 * into the knowledge graph so Yahya's graph-walk discovery
 * surfaces them when the user is on a template-related view.
 */
import { ModelRegistry, logger } from '@buildlish/core'
import { BusinessTemplate } from '../models/BusinessTemplate.model'
import { TemplateInstaller } from './TemplateInstaller'

export function registerTemplateTools(): void {
  let ToolRegistry: any
  try {
    // @ts-ignore — optional dep at boot time
    const mod = require('@buildlish/module-ai/services/ToolRegistry')
    ToolRegistry = mod?.ToolRegistry
  } catch {
    try {
      // @ts-ignore — alternate import shape
      const mod = require('@buildlish/module-ai')
      ToolRegistry = mod?.ToolRegistry
    } catch {
      logger.warn?.('[templates] ToolRegistry unavailable — skipping skill registration')
      return
    }
  }
  if (!ToolRegistry?.register) return

  // ── template.list ──────────────────────────────────────────────
  ToolRegistry.register({
    name: 'template.list',
    description:
      'List published business templates the workspace can install. Returns code, name, summary, vertical, installCount.',
    inputSchema: {
      type: 'object',
      properties: {
        vertical: { type: 'string', description: 'Filter by industry/vertical.' },
        status: { type: 'string', description: 'draft|published|deprecated', default: 'published' },
      },
    },
    async execute(args: any) {
      const where: Record<string, any> = { status: args.status || 'published' }
      if (args.vertical) where.vertical = String(args.vertical)
      const rows: any[] = await (BusinessTemplate as any).findAll({ where, limit: 100 }).catch(() => [])
      return {
        ok: true,
        summary: `${rows.length} templates`,
        data: rows.map((r) => ({
          code: r.code, name: r.name, summary: r.summary,
          vertical: r.vertical, installCount: r.installCount,
          modules: r.modules,
        })),
      }
    },
  })

  // ── template.view ──────────────────────────────────────────────
  ToolRegistry.register({
    name: 'template.view',
    description:
      'Fetch the full body of a template by code — modules, seedData, skills, knowledgeEntries, agentConfig. Use BEFORE template.install so the user can review what will land.',
    inputSchema: {
      type: 'object',
      properties: { code: { type: 'string' } },
      required: ['code'],
    },
    async execute(args: any) {
      const rows: any[] = await (BusinessTemplate as any).findAll({
        where: { code: String(args.code) }, limit: 1,
      }).catch(() => [])
      if (!rows.length) return { ok: false, error: `Template "${args.code}" not found` }
      return { ok: true, summary: rows[0].name, data: rows[0] }
    },
  })

  // ── template.install ───────────────────────────────────────────
  ToolRegistry.register({
    name: 'template.install',
    description:
      'Provision the workspace from a business template. Idempotent on (template, tenant) — re-running skips already-installed pieces. Destructive — surfaces an ApprovalCard.',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string' },
        skip: { type: 'object', description: 'Optional per-step skip flags.' },
      },
      required: ['code'],
    },
    requiresApproval: true,
    async execute(args: any, ctx: any) {
      const result = await TemplateInstaller.install({
        templateCode: String(args.code),
        tenantId: ctx?.identity?.tenantId || 'dev',
        installedBy: ctx?.identity?.userId ? `user_${ctx.identity.userId}` : 'agent_yahya',
        skip: args.skip,
      })
      return {
        ok: result.ok,
        summary: result.ok
          ? `Installed ${args.code}`
          : `Failed at step "${result.error ? '(see error)' : ''}": ${result.error || 'unknown'}`,
        data: result,
      }
    },
  })

  // ── template.author ────────────────────────────────────────────
  // The marquee Yahya capability — author a NEW template from a
  // free-form description. The agent's job is to fill out the
  // BusinessTemplate row's fields based on the user's brief; the
  // tool just persists the row.
  ToolRegistry.register({
    name: 'template.author',
    description:
      "Save a new business template (draft) from a description. Use when the user says \"build me a template for X\". The caller — Yahya — chooses the modules, seeds, skills, and knowledge entries; this tool persists them as a draft for review. Run template.publish after the user approves.",
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string', description: 'URL-safe stable id, e.g. "vet_clinic"' },
        name: { type: 'string' },
        summary: { type: 'string' },
        vertical: { type: 'string' },
        description: { type: 'string' },
        icon: { type: 'string' },
        color: { type: 'string' },
        modules: { type: 'array', items: { type: 'string' } },
        seedData: { type: 'object' },
        skills: { type: 'array' },
        knowledgeEntries: { type: 'object' },
        agentConfig: { type: 'object' },
        tags: { type: 'array', items: { type: 'string' } },
      },
      required: ['code', 'name', 'vertical', 'modules'],
    },
    requiresApproval: true,
    async execute(args: any, ctx: any) {
      const code = String(args.code).toLowerCase().replace(/[^a-z0-9_]/g, '_')
      const existing: any[] = await (BusinessTemplate as any).findAll({
        where: { code }, limit: 1,
      }).catch(() => [])
      const data = {
        code,
        name: args.name,
        summary: args.summary,
        vertical: args.vertical,
        description: args.description,
        icon: args.icon,
        color: args.color,
        modules: args.modules,
        seedData: args.seedData,
        skills: args.skills,
        knowledgeEntries: args.knowledgeEntries,
        agentConfig: args.agentConfig,
        tags: args.tags,
        status: 'draft',
        authorRef: ctx?.identity?.userId ? `agent_yahya_for_user_${ctx.identity.userId}` : 'agent_yahya',
        version: '1.0.0',
      }
      let template: any
      if (existing.length > 0) {
        await (BusinessTemplate as any).update(existing[0].id, data)
        template = await (BusinessTemplate as any).findById(existing[0].id)
      } else {
        template = await (BusinessTemplate as any).create(data)
      }
      return {
        ok: true,
        summary: `Drafted template "${args.name}"`,
        data: { code: template.code, id: template.id, status: template.status },
      }
    },
  })

  // ── template.publish ───────────────────────────────────────────
  ToolRegistry.register({
    name: 'template.publish',
    description: 'Flip a draft template to published so it appears in the install marketplace.',
    inputSchema: {
      type: 'object',
      properties: { code: { type: 'string' } },
      required: ['code'],
    },
    requiresApproval: true,
    async execute(args: any) {
      const rows: any[] = await (BusinessTemplate as any).findAll({
        where: { code: String(args.code) }, limit: 1,
      }).catch(() => [])
      if (!rows.length) return { ok: false, error: `Template "${args.code}" not found` }
      await (BusinessTemplate as any).update(rows[0].id, { status: 'published' })
      return { ok: true, summary: `Published ${args.code}` }
    },
  })
}
