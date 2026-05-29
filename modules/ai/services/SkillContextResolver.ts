import { ModelRegistry } from '@buildlish/core'
import type {
  AiFieldContext,
  AiServiceContext,
  ResolvedSkillContext,
} from './SkillContext.types'
import { SkillRegistry } from './SkillRegistry'

/**
 * SkillContextResolver — the one place that answers "what is THIS
 * model / field / service for?" by walking every layer of metadata
 * the platform has on hand.
 *
 * Layers consulted, in order:
 *
 *   1. ModelRegistry — `@Model({ ai: ... })` model-level metadata +
 *      schema (per-column type, required, reference, enum, help).
 *   2. Model's `ai.fields[name]` map — rich per-field semantics.
 *   3. Module's AGENTS.md — domain prose loaded by SkillRegistry.
 *   4. Module's services.ts — AiServiceContext[] declared at boot,
 *      registered here via `registerServices()`.
 *
 * Read-only. Discovery happens at module-load time (via SkillRegistry
 * + initial registration); this class just composes.
 */

export class SkillContextResolver {
  // Module → list of declared services. Populated by registerServices
  // at boot. Keeping it static + per-module so a future "remove
  // module" path can clear just one entry.
  private static servicesByModule = new Map<string, AiServiceContext[]>()
  // Cached lookup: which module owns a given table. Filled lazily
  // because the registry doesn't expose this directly; we read
  // `(Model as any).options.ai.module` per call.
  private static moduleByModelCache = new Map<string, string | undefined>()

  /**
   * Register the AiServiceContext list for a module. Idempotent —
   * call again to replace. Typically invoked from
   * SkillRegistry.discoverAll() after reading
   * `modules/{code}/ai/services.ts`.
   */
  static registerServices(moduleCode: string, services: AiServiceContext[]): void {
    this.servicesByModule.set(moduleCode, services.filter(Boolean))
  }

  /**
   * Read every declared service for one module — useful when an agent
   * is being dispatched to a domain and the prompt should mention all
   * non-CRUD capabilities up front.
   */
  static servicesForModule(moduleCode: string): AiServiceContext[] {
    return this.servicesByModule.get(moduleCode) || []
  }

  /**
   * Resolve the full context envelope for a model. Accepts a table
   * name (the registry's key). Returns an empty envelope when the
   * model is unknown so callers can render gracefully instead of
   * throwing on unfamiliar input.
   */
  static forModel(tableName: string): ResolvedSkillContext {
    const Model: any = ModelRegistry.get(tableName)
    if (!Model) return { model: tableName }

    const options = Model.options || {}
    const aiOptions = options.ai || {}
    const schema = Model.schema || {}
    const moduleCode = this.resolveModuleFor(tableName, aiOptions)

    const fields = this.buildFieldMap(schema, aiOptions.fields || {})

    // Domain prompt: prefer the module-level AGENTS.md (already loaded
    // by SkillRegistry), fall back to the model's own description.
    const domainPrompt = (moduleCode && SkillRegistry.getDomainPrompt(moduleCode))
      || aiOptions.description
      || undefined

    // Services: include every service registered for the owning module
    // that targets this table (or services with no `models` list,
    // which are considered module-wide).
    const services = moduleCode
      ? (this.servicesByModule.get(moduleCode) || []).filter(
        s => !s.models || s.models.length === 0 || s.models.includes(tableName),
      )
      : undefined

    return {
      model: tableName,
      module: moduleCode || undefined,
      domainPrompt,
      modelContext: {
        description: aiOptions.description,
        nameField: aiOptions.nameField,
        summaryFields: aiOptions.summaryFields,
        approvalRequired: aiOptions.approvalRequired,
      },
      fields,
      services: services && services.length > 0 ? services : undefined,
    }
  }

  /**
   * Resolve a single field's context. Returns null when the field
   * doesn't exist or is marked hidden — callers should treat that as
   * "no context available, treat as opaque".
   */
  static forField(tableName: string, fieldName: string): (AiFieldContext & { type?: string; required?: boolean; reference?: string }) | null {
    const Model: any = ModelRegistry.get(tableName)
    if (!Model) return null
    const schema = Model.schema || {}
    const def = schema[fieldName]
    if (!def) return null
    const aiField: AiFieldContext = Model.options?.ai?.fields?.[fieldName] || {}
    if (aiField.hidden) return null
    return {
      type: def.type,
      required: def.required,
      reference: def.reference?.table,
      ...aiField,
    }
  }

  /**
   * Render the resolved context as a Markdown block ready to splice
   * into a system prompt. Idempotent + bounded — callers don't have
   * to think about token budget; longer-form sections are truncated
   * before the budget would matter.
   */
  static renderForPrompt(ctx: ResolvedSkillContext, options: { maxFields?: number } = {}): string {
    const lines: string[] = []
    const maxFields = options.maxFields ?? 30

    if (ctx.domainPrompt) lines.push(ctx.domainPrompt.trim())
    if (ctx.modelContext?.description) {
      lines.push(`\n## Model: ${ctx.model}`)
      lines.push(ctx.modelContext.description)
      if (ctx.modelContext.approvalRequired?.length) {
        lines.push(`Operations requiring human approval: ${ctx.modelContext.approvalRequired.join(', ')}`)
      }
    }

    const fieldEntries = ctx.fields ? Object.entries(ctx.fields).slice(0, maxFields) : []
    if (fieldEntries.length > 0) {
      lines.push(`\n## Fields`)
      for (const [name, f] of fieldEntries) {
        const meta: string[] = []
        if (f.type) meta.push(f.type)
        if (f.required) meta.push('required')
        if (f.reference) meta.push(`→ ${f.reference}`)
        if (f.danger && f.danger !== 'none') meta.push(`${f.danger}`)
        if (f.computed) meta.push('computed')
        const desc = f.description ? ` — ${f.description}` : ''
        const examples = f.examples?.length ? ` (e.g. ${f.examples.slice(0, 3).map(e => JSON.stringify(e)).join(', ')})` : ''
        const semantics = f.valueSemantics ? ` [${f.valueSemantics}]` : ''
        const owner = f.ownerRole ? ` [owner: ${f.ownerRole}]` : ''
        lines.push(`- **${name}** _(${meta.join(', ')})_${desc}${examples}${semantics}${owner}`)
      }
    }

    if (ctx.services?.length) {
      lines.push(`\n## Module capabilities (non-CRUD)`)
      for (const s of ctx.services) {
        const dangerSuffix = s.danger && s.danger !== 'none' ? ` [${s.danger}]` : ''
        const ref = s.ref ? ` \`${s.ref}\`` : ''
        lines.push(`- **${s.code}** (${s.kind})${ref}${dangerSuffix} — ${s.description}`)
      }
    }

    return lines.join('\n')
  }

  // ── Internal helpers ──

  private static buildFieldMap(
    schema: Record<string, any>,
    aiFields: Record<string, AiFieldContext>,
  ): Record<string, AiFieldContext & { type?: string; required?: boolean; reference?: string }> {
    const out: Record<string, AiFieldContext & { type?: string; required?: boolean; reference?: string }> = {}
    const skip = new Set(['id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'tenantId', 'deletedAt'])
    for (const [name, def] of Object.entries(schema)) {
      if (skip.has(name)) continue
      const aiField = aiFields[name] || {}
      if (aiField.hidden) continue
      out[name] = {
        type: (def as any).type,
        required: (def as any).required,
        reference: (def as any).reference?.table,
        ...aiField,
      }
    }
    return out
  }

  private static resolveModuleFor(tableName: string, aiOptions: any): string | undefined {
    if (this.moduleByModelCache.has(tableName)) return this.moduleByModelCache.get(tableName)
    const code = aiOptions?.module as string | undefined
    this.moduleByModelCache.set(tableName, code)
    return code
  }
}
