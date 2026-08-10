import { ModelRegistry } from '@buildlish/core'
import { ToolRegistry } from '../ToolRegistry'
import { SkillContextResolver } from '../SkillContextResolver'
import { MemoryStore } from '../MemoryStore'

/**
 * field.* — per-field intelligence the FormView's inline Yahya
 * coachmark uses.
 *
 *   field.explain  — what is this field, what feeds off it, how is
 *                    it usually filled? Surfaces `ai.fields[name]`
 *                    metadata + any anchored memories.
 *   field.suggest  — propose a value given the surrounding record
 *                    context. Reads from sibling records + memory.
 *   field.validate — soft-check a candidate value against memory
 *                    facts ("Acme's email is ops@acme.com — you
 *                    typed sales@acme.com").
 *
 * All three are read-only — no approval needed. They're equally
 * callable by the LLM during a chat turn AND by the inline
 * `<FieldAiButton>` over a focused form field (via /api/ai/field).
 */
export function registerFieldTools(): void {
  // ── field.explain ──────────────────────────────────────────────
  ToolRegistry.register({
    name: 'field.explain',
    description:
      'Explain a single field on a model: what it captures, examples, danger level, downstream triggers, plus any memories the team has accumulated about it.',
    inputSchema: {
      type: 'object',
      properties: {
        model: { type: 'string' },
        field: { type: 'string' },
      },
      required: ['model', 'field'],
    },
    async execute(args, ctx) {
      const model = String(args.model)
      const field = String(args.field)
      const context = SkillContextResolver.forField(model, field)
      if (!context) {
        return {
          ok: false,
          error: `No context for ${model}.${field} (hidden, unknown, or no metadata).`,
        }
      }
      const viewer: any = { userId: ctx.identity.userId, tenantId: ctx.identity.tenantId }
      let linkedMemories: any[] = []
      try {
        linkedMemories = await MemoryStore.search(viewer, {
          query: `${model} ${field}`,
          limit: 5,
        })
      } catch { /* tolerate */ }
      return {
        ok: true,
        summary: `${model}.${field}`,
        data: { field: context, linkedMemories },
      }
    },
  })

  // ── field.suggest ──────────────────────────────────────────────
  ToolRegistry.register({
    name: 'field.suggest',
    description:
      'Propose a value for a field given the rest of the in-flight record. Uses memory + similar sibling records. Returns up to 3 ranked candidates with reasons. Read-only.',
    inputSchema: {
      type: 'object',
      properties: {
        model:   { type: 'string' },
        field:   { type: 'string' },
        /** Partial row the user is editing — used as context. */
        record:  { type: 'object', description: 'Other fields the user has already set on the in-flight record.' },
        /** When set, restrict to memories about this subject. */
        subjectId: { type: 'string' },
      },
      required: ['model', 'field'],
    },
    async execute(args, ctx) {
      const model = String(args.model)
      const field = String(args.field)
      const record = (args.record as Record<string, any>) || {}
      const viewer: any = { userId: ctx.identity.userId, tenantId: ctx.identity.tenantId }

      const candidates: Array<{ value: any; confidence: number; reason: string; source: 'memory' | 'similar' | 'default' }> = []

      // 1. Memory-anchored candidates — memories tagged with this
      //    (model, subject) that mention the field by name.
      try {
        const mems = await MemoryStore.search(viewer, {
          subjectModel: model,
          subjectId: args.subjectId ? String(args.subjectId) : undefined,
          query: field,
          limit: 8,
        })
        for (const m of mems) {
          // Heuristic: if the memory text matches `field: value`, lift it.
          const match = new RegExp(`${field}\\s*[:=]\\s*([^\\n.;]+)`, 'i').exec(String(m.text || ''))
          if (match && match[1]) {
            candidates.push({
              value: match[1].trim(),
              confidence: Math.min(0.95, (m.confidence ?? 0.7) + 0.05),
              reason: `Remembered fact: "${truncate(m.text, 140)}"`,
              source: 'memory',
            })
          }
        }
      } catch { /* tolerate */ }

      // 2. Similar-record candidates — find rows where the same
      //    fields-the-user-already-filled match, and use THAT row's
      //    value for the missing field.
      try {
        const Model: any = ModelRegistry.get(model) || ModelRegistry.get(model.toLowerCase())
        if (Model) {
          const anchorFields = Object.entries(record)
            .filter(([k, v]) => v != null && v !== '' && k !== field)
            .slice(0, 3)
          if (anchorFields.length > 0) {
            const where: Record<string, any> = {}
            for (const [k, v] of anchorFields) where[k] = v
            const similar: any[] = await Model.findAll({ where, limit: 5 } as any).catch(() => [])
            const counts = new Map<string, number>()
            for (const r of similar) {
              const v = r[field]
              if (v == null || v === '') continue
              const key = String(v)
              counts.set(key, (counts.get(key) ?? 0) + 1)
            }
            const ranked = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])
            for (const [value, n] of ranked.slice(0, 2)) {
              candidates.push({
                value,
                confidence: Math.min(0.85, 0.55 + n * 0.1),
                reason: `${n} similar ${model} record${n === 1 ? '' : 's'} use this value`,
                source: 'similar',
              })
            }
          }
        }
      } catch { /* tolerate */ }

      // De-duplicate by value, keep highest-confidence per value, cap at 3.
      const bestByValue = new Map<string, typeof candidates[number]>()
      for (const c of candidates) {
        const key = String(c.value).toLowerCase()
        const existing = bestByValue.get(key)
        if (!existing || c.confidence > existing.confidence) bestByValue.set(key, c)
      }
      const top = Array.from(bestByValue.values())
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, 3)

      return {
        ok: true,
        summary: top.length === 0
          ? `No suggestions for ${model}.${field} yet`
          : `${top.length} suggestion${top.length === 1 ? '' : 's'} for ${model}.${field}`,
        data: { candidates: top },
      }
    },
  })

  // ── field.validate ─────────────────────────────────────────────
  ToolRegistry.register({
    name: 'field.validate',
    description:
      'Soft-check a candidate value for a field. Reads memory for facts that contradict the value and flags them. Returns an OK / warn / conflict verdict plus the conflicting memory if any.',
    inputSchema: {
      type: 'object',
      properties: {
        model:    { type: 'string' },
        field:    { type: 'string' },
        value:    {},
        subjectId: { type: 'string' },
      },
      required: ['model', 'field', 'value'],
    },
    async execute(args, ctx) {
      const model = String(args.model)
      const field = String(args.field)
      const value = String(args.value ?? '')
      const viewer: any = { userId: ctx.identity.userId, tenantId: ctx.identity.tenantId }
      try {
        const mems = await MemoryStore.search(viewer, {
          subjectModel: model,
          subjectId: args.subjectId ? String(args.subjectId) : undefined,
          query: `${field} ${value}`,
          limit: 6,
        })
        const conflicts: Array<{ memoryId: string; text: string; expected: string }> = []
        for (const m of mems) {
          const match = new RegExp(`${field}\\s*[:=]\\s*([^\\n.;]+)`, 'i').exec(String(m.text || ''))
          if (match && match[1]) {
            const expected = match[1].trim()
            if (expected.toLowerCase() !== value.toLowerCase()) {
              conflicts.push({ memoryId: m.id, text: m.text, expected })
            }
          }
        }
        const verdict: 'ok' | 'warn' | 'conflict' = conflicts.length === 0 ? 'ok' : 'conflict'
        return {
          ok: true,
          summary: verdict === 'ok' ? `${model}.${field} = ${truncate(value, 40)} looks fine` : `${conflicts.length} conflicting memory`,
          data: { verdict, conflicts },
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })
}

function truncate(s: any, n: number): string {
  const str = String(s ?? '')
  return str.length > n ? str.slice(0, n - 1) + '…' : str
}
