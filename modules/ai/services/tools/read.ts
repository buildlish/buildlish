import { ModelRegistry } from '@buildlish/core'
import { ToolRegistry } from '../ToolRegistry'

/**
 * read.* — non-mutating data access. Every tool here is safe to call
 * without approval; the worst case is a slow query. They all resolve
 * the target via `ModelRegistry.get(table)` so any registered model
 * works without per-model wiring.
 *
 * Domain expressions accept the same shape as the rest of the
 * codebase (`[["field","op",value], ...]`). Limits are capped at
 * 500 so Yahya can't accidentally hammer a giant table.
 */
export function registerReadTools(): void {
  // ── read.list ──────────────────────────────────────────────────
  ToolRegistry.register({
    name: 'read.list',
    description:
      'List records from a model with optional filters, ordering, and a row limit. Returns the rows inline and a one-line summary. Use for "show me overdue X" / "list yesterday\'s Y" asks — does NOT open the artifact canvas (call view.open for that).',
    inputSchema: {
      type: 'object',
      properties: {
        model:  { type: 'string', description: 'Registered table name (e.g. "contacts").' },
        domain: { type: 'array', description: 'Domain expression, e.g. [["state","=","overdue"]].' },
        limit:  { type: 'integer', default: 25, maximum: 500 },
        offset: { type: 'integer', default: 0 },
        order:  { type: 'string', description: 'SQL-style ordering, e.g. "createdAt desc".' },
        fields: { type: 'array', items: { type: 'string' }, description: 'Optional subset of fields to return.' },
      },
      required: ['model'],
    },
    async execute(args) {
      const Model = resolveModel(String(args.model))
      if (!Model) return { ok: false, error: `Unknown model "${args.model}"` }
      try {
        const where = domainToWhere(args.domain)
        const rows: any[] = await Model.findAll({
          where,
          limit: clamp(args.limit as number ?? 25, 1, 500),
          offset: Math.max(0, (args.offset as number) ?? 0),
          order: args.order,
        } as any)
        const sliced = Array.isArray(args.fields) && args.fields.length > 0
          ? rows.map((r) => pick(r, args.fields as string[]))
          : rows
        return {
          ok: true,
          summary: `${rows.length} record${rows.length === 1 ? '' : 's'} from ${args.model}`,
          data: sliced,
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })

  // ── read.read ──────────────────────────────────────────────────
  ToolRegistry.register({
    name: 'read.read',
    description:
      'Fetch a single record by id. Returns the full row. Use when you already know which record you need (id known from a prior read.list or a tool result).',
    inputSchema: {
      type: 'object',
      properties: {
        model:  { type: 'string' },
        id:     { type: 'string' },
        fields: { type: 'array', items: { type: 'string' } },
      },
      required: ['model', 'id'],
    },
    async execute(args) {
      const Model = resolveModel(String(args.model))
      if (!Model) return { ok: false, error: `Unknown model "${args.model}"` }
      try {
        const row: any = await Model.findById(String(args.id))
        if (!row) return { ok: false, error: `Record not found: ${args.model}#${args.id}` }
        const data = Array.isArray(args.fields) && args.fields.length > 0
          ? pick(row, args.fields as string[])
          : row
        return { ok: true, summary: `${args.model}#${String(args.id).slice(0, 8)}`, data }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })

  // ── read.search ────────────────────────────────────────────────
  // Free-text search over a model. Uses an ilike match against the
  // model's `ai.nameField` (or schema-declared `summaryFields`) so it
  // works without per-model search wiring. Falls back to scanning
  // the first string column if no AI hints are present.
  ToolRegistry.register({
    name: 'read.search',
    description:
      'Free-text search a model by name / title / summary fields. Returns up to `limit` matching rows. Use when the user says "find X named Y" / "search Y" without a precise filter.',
    inputSchema: {
      type: 'object',
      properties: {
        model: { type: 'string' },
        query: { type: 'string' },
        limit: { type: 'integer', default: 10, maximum: 100 },
      },
      required: ['model', 'query'],
    },
    async execute(args) {
      const Model = resolveModel(String(args.model))
      if (!Model) return { ok: false, error: `Unknown model "${args.model}"` }
      const ai = (Model as any).options?.ai || {}
      const candidates: string[] = ai.nameField
        ? [ai.nameField, ...(ai.summaryFields ?? [])]
        : (ai.summaryFields ?? firstStringFields(Model))
      const query = String(args.query)

      // Build OR-domain across candidate fields. Domain leaf shape:
      // ["field", "ilike", "%value%"].
      try {
        // Many models lack ilike on findAll — issue per-field passes
        // and union the results client-side. Cheap because we cap
        // each pass at `limit`.
        const limit = clamp((args.limit as number) ?? 10, 1, 100)
        const seen = new Map<string, any>()
        for (const field of candidates) {
          try {
            const rows: any[] = await Model.findAll({
              where: { [field]: { $ilike: `%${query}%` } as any },
              limit,
            } as any)
            for (const r of rows) {
              if (!seen.has(r.id)) seen.set(r.id, r)
              if (seen.size >= limit) break
            }
          } catch { /* field doesn't support ilike — skip */ }
          if (seen.size >= limit) break
        }
        const rows = Array.from(seen.values()).slice(0, limit)
        return {
          ok: true,
          summary: `${rows.length} match${rows.length === 1 ? '' : 'es'} for "${query}" in ${args.model}`,
          data: rows,
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })

  // ── read.related ───────────────────────────────────────────────
  // Walk a relation field on a record to fetch the joined rows.
  // Mirrors `record.related` style: pass {model, id, relation} and
  // we resolve the target table via the schema's `reference.table`.
  ToolRegistry.register({
    name: 'read.related',
    description:
      'Fetch records related to a source record via a relation field. Uses the schema\'s `reference.table` to resolve the target model. Use when you have a parent row and need its children/peers.',
    inputSchema: {
      type: 'object',
      properties: {
        model:    { type: 'string', description: 'Source model.' },
        id:       { type: 'string', description: 'Source record id.' },
        relation: { type: 'string', description: 'Field name on the source that references another model.' },
        limit:    { type: 'integer', default: 50, maximum: 500 },
      },
      required: ['model', 'id', 'relation'],
    },
    async execute(args) {
      const Source = resolveModel(String(args.model))
      if (!Source) return { ok: false, error: `Unknown model "${args.model}"` }
      const fieldDef = (Source as any).schema?.[args.relation as string]
      if (!fieldDef?.reference?.table) {
        return { ok: false, error: `Field "${args.relation}" on ${args.model} has no reference.table` }
      }
      const Target = resolveModel(fieldDef.reference.table)
      if (!Target) return { ok: false, error: `Target model "${fieldDef.reference.table}" not registered` }
      try {
        const src: any = await Source.findById(String(args.id))
        if (!src) return { ok: false, error: `Source record not found: ${args.model}#${args.id}` }
        // Reverse-relation: target rows whose FK column points back at us.
        // We don't have a registry of inverse names; the common case is the
        // FK on Target sharing the relation's name, so try that first.
        const fk = args.relation
        const rows: any[] = await Target.findAll({
          where: { [fk as string]: src.id },
          limit: clamp((args.limit as number) ?? 50, 1, 500),
        } as any).catch(() => [])
        return {
          ok: true,
          summary: `${rows.length} related ${fieldDef.reference.table} row${rows.length === 1 ? '' : 's'}`,
          data: rows,
        }
      } catch (err: any) {
        return { ok: false, error: err?.message || String(err) }
      }
    },
  })
}

// ── helpers ────────────────────────────────────────────────────────

function resolveModel(table: string): any | null {
  return (
    ModelRegistry.get(table) ||
    ModelRegistry.get(table.toLowerCase()) ||
    null
  )
}

function domainToWhere(domain: unknown): Record<string, any> {
  if (!Array.isArray(domain)) return {}
  const out: Record<string, any> = {}
  for (const leaf of domain) {
    if (!Array.isArray(leaf) || leaf.length !== 3) continue
    const [field, op, value] = leaf as [string, string, any]
    switch (op) {
      case '=':  out[field] = value; break
      case '!=': out[field] = { $ne: value }; break
      case '>':  out[field] = { $gt: value }; break
      case '>=': out[field] = { $gte: value }; break
      case '<':  out[field] = { $lt: value }; break
      case '<=': out[field] = { $lte: value }; break
      case 'in': out[field] = { $in: value }; break
      case 'ilike': out[field] = { $ilike: value }; break
      default: out[field] = value
    }
  }
  return out
}

function clamp(n: number, min: number, max: number): number {
  if (Number.isNaN(n)) return min
  return Math.max(min, Math.min(max, n))
}

function pick(obj: any, keys: string[]): Record<string, any> {
  const out: Record<string, any> = {}
  for (const k of keys) if (k in obj) out[k] = obj[k]
  return out
}

function firstStringFields(Model: any): string[] {
  const schema = Model.schema ?? {}
  const out: string[] = []
  for (const [name, def] of Object.entries<any>(schema)) {
    if (def?.type === 'string' || def?.type === 'text') out.push(name)
    if (out.length >= 3) break
  }
  return out
}
