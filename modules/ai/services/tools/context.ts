import { ModelRegistry } from '@buildlish/core'
import { ToolRegistry } from '../ToolRegistry'
import { SkillContextResolver } from '../SkillContextResolver'

/**
 * context.* — discovery and introspection. All read-only.
 *
 * Yahya leans on these BEFORE touching an unfamiliar model or
 * field, so destructive verbs never get called with a guess. The
 * heavy lifting lives in `SkillContextResolver`; the tools just
 * surface its data through the AssistantPanel's tool catalog.
 */
export function registerContextTools(): void {
  // ── context.list_models ────────────────────────────────────────
  ToolRegistry.register({
    name: 'context.list_models',
    description:
      'List every registered model table the workspace knows about. Use to discover what data exists before asking for it.',
    inputSchema: { type: 'object', properties: {} },
    async execute() {
      try {
        const map: Map<string, any> = (ModelRegistry as any).getAllModels?.() ?? new Map()
        const list = Array.from(map.entries()).map(([table, Cls]: [string, any]) => {
          const ai = (Cls as any).options?.ai || {}
          return {
            table,
            className: Cls.name,
            description: ai.description ?? null,
            module: ai.module ?? null,
            hidden: !!ai.hidden,
          }
        })
        const visible = list.filter((m) => !m.hidden)
        return {
          ok: true,
          summary: `${visible.length} model${visible.length === 1 ? '' : 's'} registered`,
          data: visible,
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })

  // ── context.model ──────────────────────────────────────────────
  ToolRegistry.register({
    name: 'context.model',
    description:
      'Return rich context for a model: domain prompt, model-level metadata, per-field semantics, and module capabilities (workflows, integrations). Call BEFORE writing to a model you have not seen — especially when fields with `danger` or `triggers` exist.',
    inputSchema: {
      type: 'object',
      properties: {
        model:     { type: 'string' },
        format:    { type: 'string', enum: ['json', 'markdown'], default: 'json' },
        maxFields: { type: 'integer', default: 30 },
      },
      required: ['model'],
    },
    async execute(args) {
      try {
        const ctx = SkillContextResolver.forModel(String(args.model))
        if (args.format === 'markdown') {
          const md = SkillContextResolver.renderForPrompt(ctx, {
            maxFields: Number(args.maxFields) || 30,
          })
          return {
            ok: true,
            summary: `context for ${args.model}`,
            data: { markdown: md || `No context for "${args.model}".` },
          }
        }
        return { ok: true, summary: `context for ${args.model}`, data: ctx }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })

  // ── context.field ──────────────────────────────────────────────
  ToolRegistry.register({
    name: 'context.field',
    description:
      'Return semantic context for a single field on a model: description, examples, ownerRole, danger level, downstream triggers. Use when uncertain about a column you are about to write.',
    inputSchema: {
      type: 'object',
      properties: {
        model: { type: 'string' },
        field: { type: 'string' },
      },
      required: ['model', 'field'],
    },
    async execute(args) {
      try {
        const ctx = SkillContextResolver.forField(String(args.model), String(args.field))
        if (!ctx) {
          return {
            ok: false,
            error: `No context for ${args.model}.${args.field} (hidden, unknown, or no metadata).`,
          }
        }
        return { ok: true, summary: `context for ${args.model}.${args.field}`, data: ctx }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })

  // ── context.service ────────────────────────────────────────────
  ToolRegistry.register({
    name: 'context.service',
    description:
      'List the non-CRUD capabilities a module exposes — workflows, integrations, scheduled jobs, reports. Use to discover what else a module can do for you besides record access.',
    inputSchema: {
      type: 'object',
      properties: {
        module: { type: 'string', description: 'Module code (e.g. "crm", "accounting").' },
      },
      required: ['module'],
    },
    async execute(args) {
      try {
        const services = SkillContextResolver.servicesForModule(String(args.module))
        return {
          ok: true,
          summary: `${(services || []).length} service${(services || []).length === 1 ? '' : 's'} for ${args.module}`,
          data: services,
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })

  // ── context.list_views ─────────────────────────────────────────
  // Lists view ids registered for a model so the LLM can call
  // view.open with the correct id rather than guessing "default".
  ToolRegistry.register({
    name: 'context.list_views',
    description:
      'List the views (list / form / kanban / etc) registered for a model. Returns view ids + types so view.open can be called with the right one.',
    inputSchema: {
      type: 'object',
      properties: {
        model: { type: 'string' },
      },
      required: ['model'],
    },
    async execute(args) {
      try {
        const Model: any = ModelRegistry.get(String(args.model))
        if (!Model) return { ok: false, error: `Unknown model "${args.model}"` }
        const views = (Model as any).options?.views ?? []
        return {
          ok: true,
          summary: `${views.length} view${views.length === 1 ? '' : 's'} for ${args.model}`,
          data: views,
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })
}
