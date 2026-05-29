/**
 * ToolRegistry — server-side catalog of tools the agent can call.
 *
 * Tools are dot-namespaced strings (`view.open`, `record.update`,
 * `workflow.run`, `module.edit`). The naming maps 1:1 to the modules
 * that own them — `view.*` is implemented in this module via the core
 * ApiRouter, `module.edit` will be implemented by modules/yahya,
 * `view.edit` by modules/builder, `workflow.run` by modules/workflow,
 * `report.generate` by modules/reporting.
 *
 * Each tool advertises:
 *   - a JSON Schema for its args (so the LLM gets exact tool shapes)
 *   - a `scope` array (which permissions are needed to execute it)
 *   - `requiresApproval` for destructive ops (Mosaic approval flow)
 *   - an `execute` function that returns a `ToolResult`
 *
 * Skeleton with three example tools — view.open, record.list,
 * record.delete. Real bindings to other modules are stubbed; they
 * throw NotImplemented until wired.
 */

import type { ArtifactBlock } from '../components/AssistantPanel/protocol'

export interface ResolvedIdentity {
  userId: string
  tenantId: string
  scopes: string[]
}

export interface ToolContext {
  identity: ResolvedIdentity
  /** The conversation id — for memory storage / audit. */
  conversationId: string
}

export interface ToolDefinition {
  /** Dot-namespaced name. */
  name: string
  /** One-line description for the LLM. */
  description: string
  /** JSON Schema for `args`. */
  inputSchema: Record<string, unknown>
  /** Permission scopes the caller must have. */
  scope?: string[]
  /** Destructive — gateway will emit an ApprovalBlock instead of
   *  executing immediately, and only call execute() after approval. */
  requiresApproval?: boolean
  execute: (args: Record<string, unknown>, ctx: ToolContext) => Promise<ToolResult>
}

/**
 * UiAction — a command the live cursor overlay can run client-side.
 * Tools that want to "show" the user what they're doing return one
 * or more of these; the assistant route forwards them as SSE
 * `ui_action` events and the client's AiCursorOverlay animates.
 *
 * Wire-canonical shape — only selector-based kinds. Skill / route
 * authors can use the higher-level `UiActionInput` (below) which
 * adds field-level shortcuts, and `normalizeUiAction()` lowers them
 * to this canonical shape before they cross the SSE boundary.
 */
export type UiAction =
  | { kind: 'highlight'; selector: string; durationMs?: number; label?: string }
  | { kind: 'type';      selector: string; text: string; perCharMs?: number; label?: string }
  | { kind: 'click';     selector: string; label?: string }
  | { kind: 'clear' }

/**
 * UiActionInput — what tools / skills hand in. Adds `field_*`
 * variants that take `(model, field)` instead of a CSS selector.
 * Resolved to `[data-model="…"][data-field="…"]` at normalize time.
 * Every Buildlish form/list field wrapper emits both attrs (see
 * `renderField` in modules/web), so the shorthand is reliable.
 */
export type UiActionInput =
  | UiAction
  | { kind: 'field_highlight'; model: string; field: string; durationMs?: number; label?: string }
  | { kind: 'field_type';      model: string; field: string; text: string; perCharMs?: number; label?: string }
  | { kind: 'field_click';     model: string; field: string; label?: string }

export interface ToolResult {
  ok: boolean
  summary?: string
  data?: unknown
  /** When set, the assistant emits an artifact block alongside the result. */
  artifact?: ArtifactBlock
  /** When set, the assistant streams these to the client cursor
   *  overlay. Accepts the higher-level UiActionInput so tools can use
   *  `field_*` shortcuts; the assistant route normalizes before send. */
  uiActions?: UiActionInput[]
  error?: string
}

class _ToolRegistry {
  private readonly tools = new Map<string, ToolDefinition>()

  register(def: ToolDefinition): void {
    this.tools.set(def.name, def)
  }

  list(): ToolDefinition[] {
    return [...this.tools.values()]
  }

  /** Tools the LLM should be told about for this identity. */
  visibleFor(identity: ResolvedIdentity): ToolDefinition[] {
    return this.list().filter((t) => {
      if (!t.scope || t.scope.length === 0) return true
      return t.scope.every((s) => identity.scopes.includes(s))
    })
  }

  async execute(
    name: string,
    args: Record<string, unknown>,
    ctx: ToolContext,
  ): Promise<ToolResult> {
    const tool = this.tools.get(name)
    if (!tool) return { ok: false, error: `Unknown tool: ${name}` }
    if (tool.scope) {
      const missing = tool.scope.filter((s) => !ctx.identity.scopes.includes(s))
      if (missing.length) {
        return { ok: false, error: `Missing scope(s): ${missing.join(', ')}` }
      }
    }
    try {
      return await tool.execute(args, ctx)
    } catch (err: unknown) {
      return { ok: false, error: (err as Error).message }
    }
  }
}

export const ToolRegistry = new _ToolRegistry()

// ── Built-in tools — stubs wired to the right module names ────────

/**
 * view.open — opens a view (list / form / kanban / etc.) on the
 * artifact canvas. The user sees the actual interactive view, not
 * markdown. Once wired against ApiRouter, this is the most common
 * agent action: "show me overdue invoices" → view.open invoices list
 * with filter.
 */
ToolRegistry.register({
  name: 'view.open',
  description: 'Open a view (list / form / kanban / chart) in the artifact canvas.',
  inputSchema: {
    type: 'object',
    properties: {
      viewId: { type: 'string', description: 'Buildlish view id, e.g. "crmlead.list".' },
      model:  { type: 'string', description: 'Optional. Pick the default view for this model.' },
      filters: { type: 'array', description: 'Domain expression, e.g. [["state","=","overdue"]].' },
      interactive: { type: 'boolean', default: true },
    },
  },
  async execute(args) {
    const viewId = String(args.viewId ?? '')
    const model  = String(args.model ?? '')
    if (!viewId && !model) return { ok: false, error: 'view.open requires viewId or model' }
    return {
      ok: true,
      summary: viewId ? `Opened view ${viewId}` : `Opened default view for ${model}`,
      artifact: {
        type: 'artifact',
        kind: 'view',
        id: `view-${Date.now()}`,
        title: viewId || model,
        payload: {
          viewId: viewId || undefined,
          model: model || undefined,
          filters: (args.filters as unknown[]) ?? [],
          interactive: args.interactive !== false,
        },
      },
    }
  },
})

/**
 * record.list — read records. Cheap, idempotent, no approval. Returns
 * data inline in the chat and optionally an inline list view on the
 * canvas if `render` is true.
 */
ToolRegistry.register({
  name: 'record.list',
  description: 'List records from a model. Returns a JSON array; optionally renders an inline list view.',
  inputSchema: {
    type: 'object',
    properties: {
      model: { type: 'string' },
      filters: { type: 'array' },
      limit: { type: 'integer', default: 25 },
      render: { type: 'boolean', default: false },
    },
    required: ['model'],
  },
  async execute() {
    // TODO: wire to packages/core ApiRouter.list(model, filters, limit)
    throw new Error('NotImplemented · wire to ApiRouter')
  },
})

/**
 * record.delete — destructive. requiresApproval = true so the panel
 * shows an inline ApprovalBlock and the agent waits for the user's
 * click before executing. After approval, this function runs.
 */
ToolRegistry.register({
  name: 'record.delete',
  description: 'Delete one or more records by id. Destructive — requires user approval.',
  inputSchema: {
    type: 'object',
    properties: {
      model: { type: 'string' },
      ids:   { type: 'array', items: { type: 'string' } },
    },
    required: ['model', 'ids'],
  },
  scope: ['record:delete'],
  requiresApproval: true,
  async execute() {
    // TODO: wire to ApiRouter.delete(model, ids)
    throw new Error('NotImplemented · wire to ApiRouter')
  },
})

/**
 * view.edit — opens a code/visual editor for an existing view. Lives
 * in modules/builder; this is the bridge.
 */
ToolRegistry.register({
  name: 'view.edit',
  description: 'Open a view for editing — change fields, layout, filters. Renders the builder in the artifact canvas.',
  inputSchema: {
    type: 'object',
    properties: { viewId: { type: 'string' }, changes: { type: 'object' } },
    required: ['viewId'],
  },
  scope: ['view:edit'],
  async execute() {
    // TODO: bridge to modules/builder
    throw new Error('NotImplemented · wire to modules/builder')
  },
})

/**
 * ui.act — drive the live cursor overlay. Lets Yahya "show" the user
 * what it's doing: highlight a field, type into a form, click a
 * button. Calls are stitched into the SSE stream as ui_action events;
 * the client's AiCursorOverlay resolves the target and animates.
 *
 * Two flavours:
 *
 *   • `field_*` (preferred) — take `model` + `field`. Resolve to
 *     `[data-model="X"][data-field="Y"]`, the attrs every Buildlish
 *     form/list field wrapper already emits. Stable across themes
 *     and class renames.
 *
 *   • `selector`-based — fallback for elements that don't expose a
 *     (model, field) pair (custom panels, buttons). Use stable
 *     `[data-action="…"]` / `[data-test="…"]` hooks; never tailwind
 *     class chains.
 */
ToolRegistry.register({
  name: 'ui.act',
  description: 'Show the user what you are doing on screen: highlight a field, type into an input, or click a button. Use field_type/field_highlight/field_click with model+field for form fields (stable). Fall back to selector-based highlight/type/click only for non-field elements (buttons, custom panels). Each step queues; the cursor processes them in order.',
  inputSchema: {
    type: 'object',
    properties: {
      actions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            kind: {
              type: 'string',
              enum: [
                'field_highlight', 'field_type', 'field_click',
                'highlight', 'type', 'click', 'clear',
              ],
              description: 'Prefer the field_* variants; they target (model, field) pairs that survive UI tweaks.',
            },
            model: { type: 'string', description: 'Required for field_* kinds. The table name (e.g. "contacts").' },
            field: { type: 'string', description: 'Required for field_* kinds. The schema field name (e.g. "name").' },
            selector: { type: 'string', description: 'CSS selector. Required for the non-field variants. Prefer stable data-attrs.' },
            text: { type: 'string', description: 'Required for type / field_type. The text to append to the focused input.' },
            label: { type: 'string', description: 'Optional caption shown next to the cursor.' },
            durationMs: { type: 'integer', description: 'Optional hold duration for highlight kinds.' },
            perCharMs: { type: 'integer', description: 'Optional per-character delay for type kinds (default 35).' },
          },
          required: ['kind'],
        },
      },
    },
    required: ['actions'],
  },
  async execute(args) {
    const raw = Array.isArray(args.actions) ? (args.actions as UiActionInput[]) : []
    if (raw.length === 0) return { ok: false, error: 'ui.act requires at least one action' }
    const normalized: UiAction[] = []
    for (const action of raw) {
      const ok = normalizeUiAction(action, normalized)
      if (!ok) return { ok: false, error: `Invalid ui.act step: ${JSON.stringify(action)}` }
    }
    return {
      ok: true,
      summary: `Driving cursor (${normalized.map((a) => a.kind).join(', ')})`,
      uiActions: normalized,
    }
  },
})

/**
 * Lower a `UiActionInput` to the canonical wire `UiAction`. The
 * `field_*` kinds expand to selector-based ones using the standard
 * `[data-model][data-field]` attrs. Returns false if the action is
 * malformed (missing model/field/selector/text where required).
 *
 * Exported so the assistant route + any tool that emits uiActions
 * can normalize defensively before they cross the SSE boundary.
 */
export function normalizeUiAction(action: any, out: UiAction[]): boolean {
  if (!action || typeof action !== 'object') return false
  const kind = String(action.kind ?? '')
  switch (kind) {
    case 'clear':
      out.push({ kind: 'clear' })
      return true
    case 'highlight':
      if (!action.selector) return false
      out.push({ kind: 'highlight', selector: String(action.selector), durationMs: action.durationMs, label: action.label })
      return true
    case 'type':
      if (!action.selector || typeof action.text !== 'string') return false
      out.push({ kind: 'type', selector: String(action.selector), text: String(action.text), perCharMs: action.perCharMs, label: action.label })
      return true
    case 'click':
      if (!action.selector) return false
      out.push({ kind: 'click', selector: String(action.selector), label: action.label })
      return true
    case 'field_highlight': {
      const sel = fieldSelector(action)
      if (!sel) return false
      out.push({ kind: 'highlight', selector: sel, durationMs: action.durationMs, label: action.label })
      return true
    }
    case 'field_type': {
      const sel = fieldSelector(action)
      if (!sel || typeof action.text !== 'string') return false
      // Drill into the wrapper so the cursor targets the actual input.
      // The Yahya overlay's `type` action focuses the element and uses
      // the native value setter; we point it at the first input/textarea
      // descendant of the field wrapper for a hit-rate close to 100%.
      out.push({ kind: 'type', selector: `${sel} input, ${sel} textarea`, text: String(action.text), perCharMs: action.perCharMs, label: action.label })
      return true
    }
    case 'field_click': {
      const sel = fieldSelector(action)
      if (!sel) return false
      out.push({ kind: 'click', selector: sel, label: action.label })
      return true
    }
    default:
      return false
  }
}

function fieldSelector(action: any): string | null {
  const model = action.model ? String(action.model) : null
  const field = action.field ? String(action.field) : null
  if (!model || !field) return null
  return `[data-model="${cssEscape(model)}"][data-field="${cssEscape(field)}"]`
}

/** Minimal CSS-attribute-value escape — handles the chars likely in
 *  table / field names (underscore, hyphen, dot). Falls back to JSON
 *  stringification for anything weirder. */
function cssEscape(value: string): string {
  if (/^[A-Za-z0-9_\-.]+$/.test(value)) return value
  return JSON.stringify(value).slice(1, -1)
}

/**
 * module.edit — live-edits a module: add a model, add a field,
 * change a workflow. Lives in modules/yahya; this is the bridge.
 */
ToolRegistry.register({
  name: 'module.edit',
  description: 'Edit a module live — add a model, add a field, change a workflow, modify logic.',
  inputSchema: {
    type: 'object',
    properties: { moduleCode: { type: 'string' }, changes: { type: 'object' } },
    required: ['moduleCode', 'changes'],
  },
  scope: ['module:edit'],
  requiresApproval: true,
  async execute() {
    // TODO: bridge to modules/yahya
    throw new Error('NotImplemented · wire to modules/yahya')
  },
})

/**
 * workflow.run — fire-and-forget. The artifact shows the running
 * instance with status updates.
 */
ToolRegistry.register({
  name: 'workflow.run',
  description: 'Trigger a workflow with parameters. Streams status into the artifact canvas.',
  inputSchema: {
    type: 'object',
    properties: { workflowId: { type: 'string' }, params: { type: 'object' } },
    required: ['workflowId'],
  },
  scope: ['workflow:run'],
  async execute() {
    // TODO: wire to modules/workflow
    throw new Error('NotImplemented · wire to modules/workflow')
  },
})

/**
 * report.generate — generates a report (PDF / HTML / CSV) and shows
 * it in the canvas.
 */
ToolRegistry.register({
  name: 'report.generate',
  description: 'Generate a report from a saved template + parameters. Result is rendered in the canvas.',
  inputSchema: {
    type: 'object',
    properties: { reportId: { type: 'string' }, params: { type: 'object' } },
    required: ['reportId'],
  },
  scope: ['report:generate'],
  async execute() {
    // TODO: wire to modules/reporting
    throw new Error('NotImplemented · wire to modules/reporting')
  },
})

/**
 * bridgeMcpTools — mirror every MCPServer tool into this registry so
 * the AssistantPanel UI sees the unified catalog (auto-generated CRUD,
 * module-authoring verbs, memory/suggestion tools, custom tools every
 * module registered).
 *
 * The bridge wraps each MCP tool in a `ToolDefinition` whose `execute`
 * forwards to `MCPServer.executeTool()`. Dot-namespacing is preserved
 * (MCP names are already snake-cased like `ai_memories_search`, which
 * we render as-is in the UI catalog).
 *
 * Call this from a module's initialize() once MCPServer has finished
 * its build. Subsequent calls are idempotent — re-registering a tool
 * by name replaces it.
 *
 * `_buildlishUserId` is injected from `ctx.identity.userId` so MCP
 * tool handlers that gate by user (composio, spawn_subagent, etc.)
 * see the same identity SecurityGate resolved upstream.
 */
export async function bridgeMcpTools(): Promise<{ bridged: number }> {
  let bridged = 0
  try {
    const coreModuleId = '@buildlish/core'
    const core: any = await import(/* @vite-ignore */ coreModuleId)
    const MCPServer = core?.MCPServer
    if (!MCPServer) return { bridged: 0 }
    const tools: any[] = MCPServer.listTools?.() || []
    for (const t of tools) {
      // Skip tools the AssistantPanel already declares natively so
      // first-class blocks (view.open / record.list) keep their richer
      // artifact wiring.
      if (ToolRegistry['tools' as keyof typeof ToolRegistry] && (ToolRegistry as any).tools.has(t.name)) continue
      ToolRegistry.register({
        name: t.name,
        description: t.description || `(no description)`,
        inputSchema: t.inputSchema || { type: 'object', properties: {} },
        requiresApproval: !!t.requiresApproval,
        async execute(args, ctx) {
          try {
            const result = await MCPServer.executeTool(t.name, {
              ...args,
              _buildlishUserId: ctx.identity?.userId,
            })
            const text = typeof result?.content?.[0]?.text === 'string' ? result.content[0].text : JSON.stringify(result || {})
            return {
              ok: !result?.isError,
              summary: text.slice(0, 400),
              data: result,
            }
          } catch (err: any) {
            return { ok: false, error: err?.message || String(err) }
          }
        },
      })
      bridged++
    }
  } catch { /* MCPServer unavailable — UI keeps its native tools */ }
  return { bridged }
}
