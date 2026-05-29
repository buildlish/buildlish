/**
 * BindingResolver — turns a WebNode's `bindings` jsonb into resolved prop values
 * at render time.
 *
 * Binding shape (per prop):
 *   { source: 'model:<table>'        record: 'expr', field: 'fieldName', transform?: 'pipe|chain' }
 *   { source: 'datasource:<code>',   field: 'fieldName' }
 *   { source: 'param:<name>' }
 *   { source: 'ctx:<path>' }
 *   { source: 'now' }
 *   { source: 'literal', value: ... }
 *
 * Record expressions support:
 *   $loop.item            — when inside a collection iteration
 *   $route.params.slug    — URL params
 *   <table>[<field>=<expr>] — single-record lookup
 *   $ctx.<path>           — page context (current record for collection pages)
 */

import { ModelRegistry, logger } from '@buildlish/core'
import { WebDataSource } from '../models/WebDataSource.model'

export interface BindingContext {
  /** Route params (slug, etc.) */
  params?: Record<string, string | string[]>
  /** Page-level context (for collection routes: { record: {...} }) */
  pageContext?: Record<string, unknown>
  /** The current $loop.item when inside a collection node */
  loopItem?: Record<string, unknown>
  /** Project id for scoping data source queries */
  projectId?: string
  /** Per-request cache so duplicate bindings on a page only query once */
  cache?: Map<string, unknown>
}

export interface Binding {
  source: string
  record?: string
  field?: string
  value?: unknown
  transform?: string
  filter?: Record<string, unknown>
  default?: unknown
}

export type Bindings = Record<string, Binding>

// ── Public API ──

export class BindingResolver {
  /**
   * Resolve every binding on a node. Returns the merged props (props + resolved
   * binding overrides).
   */
  static async resolveProps(
    baseProps: Record<string, unknown> | null | undefined,
    bindings: Bindings | null | undefined,
    ctx: BindingContext,
  ): Promise<Record<string, unknown>> {
    const out: Record<string, unknown> = { ...(baseProps ?? {}) }
    if (!bindings) return out

    const cache = ctx.cache ?? new Map<string, unknown>()
    const inner = { ...ctx, cache }

    for (const [propName, binding] of Object.entries(bindings)) {
      try {
        const value = await this.evaluate(binding, inner)
        if (value !== undefined) out[propName] = value
      } catch (err) {
        logger.warn(`BindingResolver: prop "${propName}" failed`, err)
        if (binding.default !== undefined) out[propName] = binding.default
      }
    }
    return out
  }

  /**
   * Resolve a single binding to a value.
   */
  static async evaluate(binding: Binding, ctx: BindingContext): Promise<unknown> {
    const source = binding.source ?? ''

    if (source === 'literal') return binding.value
    if (source === 'now') return new Date().toISOString()

    if (source.startsWith('param:')) {
      const name = source.slice('param:'.length)
      return ctx.params?.[name]
    }

    if (source.startsWith('ctx:')) {
      const path = source.slice('ctx:'.length)
      return getPath(ctx.pageContext, path)
    }

    if (source === '$loop.item' || source === 'loop') {
      if (binding.field) return getPath(ctx.loopItem, binding.field)
      return ctx.loopItem
    }

    if (source.startsWith('model:')) {
      const table = source.slice('model:'.length)
      const record = await this.resolveModelRecord(table, binding, ctx)
      if (!record) return binding.default
      if (binding.field) return getPath(record, binding.field)
      return record
    }

    if (source.startsWith('datasource:')) {
      const code = source.slice('datasource:'.length)
      const records = await this.resolveDataSource(code, ctx)
      if (!records) return binding.default
      if (binding.field) {
        return Array.isArray(records)
          ? records.map((r) => getPath(r as Record<string, unknown>, binding.field!))
          : getPath(records as Record<string, unknown>, binding.field)
      }
      return records
    }

    return binding.default
  }

  /**
   * Fetch a single record from an ERP model. Supports lookup-by-param via the
   * `record` expression: `products[slug=$route.params.slug]`.
   */
  private static async resolveModelRecord(
    table: string,
    binding: Binding,
    ctx: BindingContext,
  ): Promise<Record<string, unknown> | null> {
    const cacheKey = `model:${table}:${JSON.stringify(binding)}:${JSON.stringify(ctx.params ?? {})}`
    if (ctx.cache?.has(cacheKey)) return ctx.cache.get(cacheKey) as Record<string, unknown> | null

    const ModelClass = ModelRegistry.getAllModels().get(table) as any
    if (!ModelClass?.findAll) return null

    let where: Record<string, unknown> = {}
    if (binding.filter) where = { ...binding.filter }

    // Parse the `record` expression: `table[field=value]`
    if (binding.record) {
      const m = binding.record.match(/^[a-zA-Z_][\w]*\[([^=]+)=([^\]]+)\]$/)
      if (m) {
        const field = m[1].trim()
        const valueExpr = m[2].trim()
        where[field] = this.resolveValueExpr(valueExpr, ctx)
      } else if (binding.record === '$loop.item' && ctx.loopItem) {
        return ctx.loopItem as Record<string, unknown>
      }
    }

    const rows: any[] = await ModelClass.findAll({ where, limit: 1 }).catch(() => [])
    const result = rows[0] ?? null
    ctx.cache?.set(cacheKey, result)
    return result
  }

  /**
   * Resolve a WebDataSource by code into a list (or single record).
   */
  private static async resolveDataSource(
    code: string,
    ctx: BindingContext,
  ): Promise<unknown[] | Record<string, unknown> | null> {
    const cacheKey = `ds:${code}:${ctx.projectId}:${JSON.stringify(ctx.params ?? {})}`
    if (ctx.cache?.has(cacheKey)) return ctx.cache.get(cacheKey) as never

    const where: Record<string, unknown> = { code, status: 'active' }
    if (ctx.projectId) where.projectId = ctx.projectId

    const sources: any[] = await WebDataSource.findAll({ where, limit: 1 }).catch(() => [])
    const ds = sources[0]
    if (!ds) return null

    if (ds.sourceType === 'model' && ds.modelName) {
      const ModelClass = ModelRegistry.getAllModels().get(ds.modelName) as any
      if (!ModelClass?.findAll) return null

      const query = this.resolveQuery(ds.query, ctx)
      const orderBy = ds.orderBy ?? undefined
      const limit = ds.limit ?? 50
      const select = ds.select ?? undefined

      const rows: any[] = await ModelClass.findAll({ where: query, orderBy, limit, select }).catch(() => [])
      ctx.cache?.set(cacheKey, rows)
      return rows
    }

    if (ds.sourceType === 'rest' && ds.endpoint) {
      try {
        const url = this.resolveEndpoint(ds.endpoint, ctx)
        const res = await fetch(url, { method: 'GET' })
        if (!res.ok) return null
        const data = await res.json()
        ctx.cache?.set(cacheKey, data)
        return data
      } catch {
        return null
      }
    }

    if (ds.sourceType === 'static') {
      ctx.cache?.set(cacheKey, ds.query ?? null)
      return ds.query ?? null
    }

    return null
  }

  // ── expression helpers ──

  private static resolveValueExpr(expr: string, ctx: BindingContext): unknown {
    const trimmed = expr.trim()
    if (trimmed.startsWith('$route.params.')) {
      return ctx.params?.[trimmed.slice('$route.params.'.length)]
    }
    if (trimmed.startsWith('$loop.item')) {
      const path = trimmed.slice('$loop.item'.length).replace(/^\./, '')
      return path ? getPath(ctx.loopItem, path) : ctx.loopItem
    }
    if (trimmed.startsWith('$ctx.')) {
      return getPath(ctx.pageContext, trimmed.slice('$ctx.'.length))
    }
    // Strip wrapping quotes for literal strings
    if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
      return trimmed.slice(1, -1)
    }
    if (!isNaN(Number(trimmed))) return Number(trimmed)
    return trimmed
  }

  private static resolveQuery(query: unknown, ctx: BindingContext): Record<string, unknown> {
    if (!query || typeof query !== 'object') return {}
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(query as Record<string, unknown>)) {
      out[k] = typeof v === 'string' && v.startsWith('$') ? this.resolveValueExpr(v, ctx) : v
    }
    return out
  }

  private static resolveEndpoint(url: string, ctx: BindingContext): string {
    return url.replace(/\{(\$[^}]+)\}/g, (_, expr) => String(this.resolveValueExpr(expr, ctx) ?? ''))
  }
}

function getPath(obj: unknown, path: string): unknown {
  if (!obj || typeof obj !== 'object') return undefined
  const parts = path.split('.')
  let cur: unknown = obj
  for (const p of parts) {
    if (cur && typeof cur === 'object' && p in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[p]
    } else {
      return undefined
    }
  }
  return cur
}
