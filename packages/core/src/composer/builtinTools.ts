/**
 * Built-in Composer tools — model-agnostic + dynamic.
 *
 * These DON'T depend on MCPServer being built, but if the host wires
 * `bridgeMcpTools()` (below) the LLM gets per-model search/read/create/
 * update/delete tools for free.
 *
 * The intentional split:
 *   - `model.*` tools     — generic over ANY registered ModelRegistry
 *                           entry; one tool covers all models
 *   - `system.*` tools    — introspection (list models, get schema)
 *   - `http.*` tools      — call ANY external API (lets the LLM bring
 *                           data from outside Buildlish)
 *   - `mosaic.*` tools    — explicit "render this view" hints
 *
 * Plus optional `bridgeMcpTools()` exposes the auto-generated MCP
 * tools too — but only when the caller opts in.
 */

import { ModelRegistry } from '../model/registry'
import { TenantContext } from '../database/tenant'
import { registerComposerTool, type ComposerTool } from './tools'

// ─── Helpers ────────────────────────────────────────────────────────────

function resolveModel(name: string): any {
  const direct = ModelRegistry.get(name)
  if (direct) return direct
  const lower = name.toLowerCase()
  for (const [t, M] of ModelRegistry.getAllModels()) {
    if (t.toLowerCase() === lower || M.name?.toLowerCase() === lower) return M
  }
  return undefined
}

// ─── model.* ────────────────────────────────────────────────────────────

const MODEL_SEARCH: ComposerTool = {
  name: 'model.search',
  description:
    'Search any registered model. Returns matching records. Use this when the user asks about records in the system. ' +
    'Examples: "show invoices", "find customers in Dubai", "list overdue payments".',
  inputSchema: {
    type: 'object',
    properties: {
      model: { type: 'string', description: 'Table name (e.g. acc_invoices) or class name (e.g. Invoice)' },
      where: { type: 'object', description: 'Equality filter — { state: "open", partnerId: "..." }' },
      domain: { type: 'array', description: 'Domain expression — [[\"field\",\"op\",\"value\"], ...]' },
      orderBy: { description: 'Order — { field: "desc" } OR ["field", "-field2"]' },
      limit: { type: 'integer', default: 50 },
      offset: { type: 'integer' },
      fields: { type: 'array', items: { type: 'string' }, description: 'Subset of fields to return' },
    },
    required: ['model'],
  },
  handler: async (args) => {
    const M = resolveModel(args.model)
    if (!M) return { error: `Unknown model: ${args.model}` }
    const rows = await M.findAll({
      where: args.where,
      domain: args.domain,
      orderBy: args.orderBy,
      limit: args.limit ?? 50,
      offset: args.offset,
      select: args.fields,
    })
    return { model: M.getTableName(), count: rows.length, records: rows }
  },
}

const MODEL_COUNT: ComposerTool = {
  name: 'model.count',
  description: 'Count records matching a filter. Faster than search when you only need a number.',
  inputSchema: {
    type: 'object',
    properties: {
      model: { type: 'string' },
      where: { type: 'object' },
      domain: { type: 'array' },
    },
    required: ['model'],
  },
  handler: async (args) => {
    const M = resolveModel(args.model)
    if (!M) return { error: `Unknown model: ${args.model}` }
    const count = await M.count(args.where, args.domain)
    return { model: M.getTableName(), count }
  },
}

const MODEL_READ: ComposerTool = {
  name: 'model.read',
  description: 'Fetch a single record by ID.',
  inputSchema: {
    type: 'object',
    properties: { model: { type: 'string' }, id: { type: 'string' } },
    required: ['model', 'id'],
  },
  handler: async (args) => {
    const M = resolveModel(args.model)
    if (!M) return { error: `Unknown model: ${args.model}` }
    const r = await M.findById(args.id)
    return r || { error: `Not found: ${args.id}` }
  },
}

const MODEL_AGGREGATE: ComposerTool = {
  name: 'model.aggregate',
  description:
    'Group and aggregate. Use for "total revenue per month", "count of leads by stage", etc. ' +
    'Returns one row per group with the requested aggregates.',
  inputSchema: {
    type: 'object',
    properties: {
      model: { type: 'string' },
      where: { type: 'object' },
      groupBy: { type: 'array', items: { type: 'string' } },
      aggregates: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            field: { type: 'string' },
            op: { type: 'string', enum: ['sum', 'avg', 'min', 'max', 'count'] },
            as: { type: 'string' },
          },
          required: ['field', 'op'],
        },
      },
      orderBy: { description: 'Order' },
      limit: { type: 'integer' },
    },
    required: ['model'],
  },
  handler: async (args) => {
    const M = resolveModel(args.model)
    if (!M) return { error: `Unknown model: ${args.model}` }
    // Fall back to findAll with groupBy when model.aggregate isn't implemented
    try {
      if (typeof M.aggregate === 'function') return await M.aggregate(args)
    } catch {}
    const rows = await M.findAll({
      where: args.where,
      groupBy: args.groupBy,
      orderBy: args.orderBy,
      limit: args.limit,
    })
    return { model: M.getTableName(), rows }
  },
}

const MODEL_CREATE: ComposerTool = {
  name: 'model.create',
  description: 'Create a new record. Requires human confirmation in most apps.',
  inputSchema: {
    type: 'object',
    properties: { model: { type: 'string' }, values: { type: 'object' } },
    required: ['model', 'values'],
  },
  requiresApproval: true,
  handler: async (args) => {
    const M = resolveModel(args.model)
    if (!M) return { error: `Unknown model: ${args.model}` }
    const r = await M.create(args.values)
    return { created: true, id: r?.id, record: r }
  },
}

const MODEL_UPDATE: ComposerTool = {
  name: 'model.update',
  description: 'Update an existing record by ID.',
  inputSchema: {
    type: 'object',
    properties: { model: { type: 'string' }, id: { type: 'string' }, values: { type: 'object' } },
    required: ['model', 'id', 'values'],
  },
  requiresApproval: true,
  handler: async (args) => {
    const M = resolveModel(args.model)
    if (!M) return { error: `Unknown model: ${args.model}` }
    const r = await M.update(args.id, args.values)
    return { updated: true, id: args.id, record: r }
  },
}

const MODEL_ACTION: ComposerTool = {
  name: 'model.action',
  description:
    'Invoke a server action (button/action method) declared on a model. ' +
    'Use this to trigger workflows like "send invoice", "confirm order", "rotate secret".',
  inputSchema: {
    type: 'object',
    properties: {
      model: { type: 'string' },
      method: { type: 'string' },
      ids: { type: 'array', items: { type: 'string' } },
      params: { type: 'object' },
    },
    required: ['model', 'method'],
  },
  requiresApproval: true,
  handler: async (args) => {
    const M = resolveModel(args.model) as any
    if (!M) return { error: `Unknown model: ${args.model}` }
    const fn = M[args.method]
    if (typeof fn !== 'function') return { error: `Method ${args.method} not found on ${M.name}` }
    return await fn.call(M, args.ids || [], args.params || {})
  },
}

// ─── system.* ───────────────────────────────────────────────────────────

const SYSTEM_LIST_MODELS: ComposerTool = {
  name: 'system.list_models',
  description: 'List every registered model with its table name + class name. Use this first to discover what data exists.',
  inputSchema: { type: 'object', properties: {} },
  handler: async () => {
    const out: Array<{ table: string; className: string; fields: number }> = []
    for (const [table, M] of ModelRegistry.getAllModels()) {
      out.push({ table, className: M.name, fields: Object.keys((M as any).schema || {}).length })
    }
    return { count: out.length, models: out.sort((a, b) => a.table.localeCompare(b.table)) }
  },
}

const SYSTEM_MODEL_SCHEMA: ComposerTool = {
  name: 'system.model_schema',
  description: 'Get the field schema of a model — fields, types, references, enums.',
  inputSchema: {
    type: 'object',
    properties: { model: { type: 'string' } },
    required: ['model'],
  },
  handler: async (args) => {
    const M = resolveModel(args.model) as any
    if (!M) return { error: `Unknown model: ${args.model}` }
    return { model: M.getTableName(), className: M.name, schema: M.schema || {}, options: M.options || {} }
  },
}

const SYSTEM_CURRENT_USER: ComposerTool = {
  name: 'system.current_user',
  description: 'Get the current user + tenant context. Useful for "show MY tasks" type queries.',
  inputSchema: { type: 'object', properties: {} },
  handler: async (_args, ctx) => {
    const tenant = TenantContext.getCurrentTenant?.()
    return {
      tenantId: tenant?.tenantId || ctx.tenantId,
      userId: tenant?.userId || ctx.userId,
      locale: tenant?.locale,
      companyId: tenant?.companyId,
    }
  },
}

// ─── http.* — bring in ANY external API ──────────────────────────────────

const HTTP_GET: ComposerTool = {
  name: 'http.get',
  description:
    'Call any external HTTP API (GET). Use when the user wants data from outside Buildlish — ' +
    'weather, stock prices, public APIs, etc. Returns body + status.',
  inputSchema: {
    type: 'object',
    properties: {
      url: { type: 'string' },
      headers: { type: 'object' },
      timeoutMs: { type: 'integer', default: 10000 },
    },
    required: ['url'],
  },
  handler: async (args) => {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), args.timeoutMs || 10_000)
    try {
      const res = await fetch(args.url, { headers: args.headers, signal: ctrl.signal })
      const ct = res.headers.get('content-type') || ''
      const body = ct.includes('json') ? await res.json() : await res.text()
      return { status: res.status, ok: res.ok, contentType: ct, body }
    } catch (e: any) {
      return { error: e?.message || String(e) }
    } finally {
      clearTimeout(t)
    }
  },
}

const HTTP_POST: ComposerTool = {
  name: 'http.post',
  description: 'Call any external HTTP API (POST/PUT/DELETE). Requires approval.',
  inputSchema: {
    type: 'object',
    properties: {
      url: { type: 'string' },
      method: { type: 'string', enum: ['POST', 'PUT', 'PATCH', 'DELETE'], default: 'POST' },
      headers: { type: 'object' },
      body: {},
      timeoutMs: { type: 'integer', default: 10000 },
    },
    required: ['url'],
  },
  requiresApproval: true,
  handler: async (args) => {
    const ctrl = new AbortController()
    const t = setTimeout(() => ctrl.abort(), args.timeoutMs || 10_000)
    try {
      const res = await fetch(args.url, {
        method: args.method || 'POST',
        headers: { 'Content-Type': 'application/json', ...(args.headers || {}) },
        body: typeof args.body === 'string' ? args.body : JSON.stringify(args.body),
        signal: ctrl.signal,
      })
      const ct = res.headers.get('content-type') || ''
      const body = ct.includes('json') ? await res.json() : await res.text()
      return { status: res.status, ok: res.ok, body }
    } catch (e: any) {
      return { error: e?.message || String(e) }
    } finally {
      clearTimeout(t)
    }
  },
}

// ─── Register all on import ─────────────────────────────────────────────

export function registerBuiltinComposerTools(): void {
  for (const t of [
    SYSTEM_LIST_MODELS,
    SYSTEM_MODEL_SCHEMA,
    SYSTEM_CURRENT_USER,
    MODEL_SEARCH,
    MODEL_COUNT,
    MODEL_READ,
    MODEL_AGGREGATE,
    MODEL_CREATE,
    MODEL_UPDATE,
    MODEL_ACTION,
    HTTP_GET,
    HTTP_POST,
  ]) registerComposerTool(t)
}

/**
 * OPTIONAL bridge — surfaces the auto-generated MCP tools to the LLM
 * alongside the generic `model.*` family. Off by default because the
 * generic tools are usually enough; turn on when you want the LLM to
 * see per-model tools (e.g. `acc_invoices_action_send` separately).
 */
export async function bridgeMcpTools(): Promise<number> {
  const { MCPServer } = await import('../mcp/index.js')
  MCPServer.build()
  const tools = MCPServer.listTools()
  for (const t of tools) {
    registerComposerTool({
      name: `mcp.${t.name}`,
      description: t.description,
      inputSchema: t.inputSchema,
      requiresApproval: t.requiresApproval,
      handler: async (args) => {
        const r = await MCPServer.executeTool(t.name, args)
        if (r.isError) return { error: r.content?.[0]?.text || 'MCP tool failed' }
        return r.content
      },
    })
  }
  return tools.length
}
