/**
 * POST /api/ai/assistant — streaming SSE endpoint for the AssistantPanel.
 *
 * Request body:
 *   {
 *     message: string,
 *     providerId?: string,   // UUID of an llm_providers row; null/undefined = tenant default
 *     context?: { kind, id, label, data },
 *     history?: AIMessage[], // optional prior turns for multi-turn
 *   }
 *
 * Response: text/event-stream. Each `data:` line is a JSON-encoded
 * event matching the panel's protocol:
 *
 *   data: { "type": "block", "block": { "type":"text", "text":"" } }
 *   data: { "type": "text_delta",   "text": "Hello" }
 *   data: { "type": "block", "block": { "type":"tool_call", ... } }
 *   data: { "type": "block", "block": { "type":"tool_result", ... } }
 *   data: { "type": "artifact", "artifact": {...} }
 *   data: { "type": "end" }
 *
 * Drives a real agent loop:
 *   1. Build tool catalog from ToolRegistry.visibleFor(identity)
 *   2. Stream tokens from LLMProviderRegistry.stream(providerId, …)
 *      — text deltas become SSE deltas; tool_use_* chunks accumulate
 *   3. When the LLM emits a tool call, execute via ToolRegistry,
 *      emit tool_result + optional artifact, append to history, loop
 *   4. Stop on end_turn / stop, or after MAX_AGENT_ROUNDS
 *
 * Also exposes:
 *   GET /api/ai/providers → list of active LlmProvider rows for the
 *   panel's model picker.
 *
 * Falls back to a deterministic demo response if no LLM provider is
 * configured (so the panel is usable before keys are wired).
 */

import type { Request, Response, Router as RouterType } from '@buildlish/core'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { Router } = require('express') as { Router: () => RouterType }

import { ModelRegistry } from '@buildlish/core'
import { ToolRegistry } from '../services/ToolRegistry'
import type { ResolvedIdentity } from '../services/ToolRegistry'
import { LLMProviderRegistry } from '../services/LLMProviderRegistry'
import type { AIMessage, AIToolDefinition, AIProviderInterface } from '../services/types'
import { LlmProvider } from '../models/LlmProvider.model'

/**
 * Resolve `builder_providers` rows via ModelRegistry so the ai
 * module can share the same provider catalog the builder module
 * already populated, without taking a hard dependency on
 * `@buildlish/module-builder`. Returns null when the table isn't
 * registered (legacy environments).
 */
function getBuilderProviderModel(): any | null {
  try { return ModelRegistry.get('builder_providers') || null }
  catch { return null }
}

/**
 * Construct an LLM adapter from a `builder_providers` row by reaching
 * into LLMProviderRegistry's factory map directly. Mirrors what
 * `AIProviderService.resolveBuilderRow` does in modules/builder, but
 * lives here so the ai module can resolve a builder_providers row
 * without importing the builder package.
 *
 * The legacy API-key column is read off the row when present; rows
 * that have migrated to SecretsService expose a `getDecryptedKey()`
 * static method on their model — call that when available.
 */
async function adapterForBuilderRow(BuilderProvider: any, row: any): Promise<AIProviderInterface | null> {
  if (!row || row.isActive === false) return null
  const kind = String(row.provider || '').trim()
  if (!kind || !LLMProviderRegistry.hasKind(kind)) return null

  let apiKey: string | null = row.apiKey ?? null
  if (typeof BuilderProvider?.getDecryptedKey === 'function') {
    try { apiKey = await BuilderProvider.getDecryptedKey(row.id) } catch { /* fall back */ }
  }
  if (!apiKey && kind !== 'ollama') return null

  const factories: Map<string, (args: any) => AIProviderInterface> | undefined =
    (LLMProviderRegistry as any).factories
  const factory = factories?.get(kind)
  if (!factory) return null

  return factory({
    apiKey: apiKey || '',
    model: row.model,
    maxTokens: Number(row.maxTokens) || 16384,
    temperature: Number(row.temperature) || 0.7,
    baseUrl: row.baseUrl ?? null,
    options: row.options ?? null,
  })
}

const MAX_AGENT_ROUNDS = 8

interface SsePayload {
  type: 'block' | 'text_delta' | 'artifact' | 'ui_action' | 'end' | 'error'
  [k: string]: unknown
}

const SYSTEM_PROMPT = `You are Yahya, the Buildlish AI assistant.

You help business users navigate, query, and modify their business data
through their Buildlish workspace. When the user asks for something
concrete (show data, send an email, create a record, build a screen),
call the appropriate tool. Don't describe what you would do — do it.

Be concise. Confirm completed actions in one short sentence. Never
expose internal IDs, API URLs, or implementation details unless asked.
If a tool requires approval, the platform will prompt the user — just
call the tool, you don't need to ask for permission first.`

export function createAssistantRouter(): RouterType {
  const router = Router()

  // ── GET /api/ai/providers ─────────────────────────────────────────
  // Powers the panel's model picker. Returns active rows from BOTH
  // `builder_providers` (the table modules/builder already uses + has
  // API keys configured against) AND `llm_providers` (the unified
  // catalog). The panel sees them as a single flat list keyed by
  // id; the assistant route resolves the id back to the right table
  // when streaming.
  router.get('/providers', async (_req: Request, res: Response) => {
    try {
      const collected: Array<{
        id: string; name: string; kind: string; model: string;
        defaultFor: string | null; source: 'builder' | 'llm';
      }> = []

      // Builder provider rows — same table modules/builder reads.
      const BuilderProvider = getBuilderProviderModel()
      if (BuilderProvider) {
        try {
          const builderRows: any[] = await BuilderProvider.findAll({ where: { isActive: true } } as any)
          for (const r of (Array.isArray(builderRows) ? builderRows : [])) {
            collected.push({
              id: r.id, name: r.name, kind: String(r.provider ?? ''), model: r.model,
              defaultFor: null, source: 'builder',
            })
          }
        } catch (e) {
          console.error('[assistant route] builder_providers fetch failed:', e)
        }
      }

      // llm_providers rows — kept for environments that have migrated.
      try {
        const llmRows: any[] = await (LlmProvider as any).findAll({ where: { isActive: true } } as any)
        for (const r of (Array.isArray(llmRows) ? llmRows : [])) {
          collected.push({
            id: r.id, name: r.name, kind: r.kind, model: r.model,
            defaultFor: r.defaultFor ?? null, source: 'llm',
          })
        }
      } catch (e) {
        // llm_providers table may not exist if the schema hasn't been
        // migrated — that's expected; builder_providers carries the load.
        console.error('[assistant route] llm_providers fetch failed:', e)
      }

      collected.sort((a, b) => {
        const aDef = a.defaultFor === 'reasoning' ? 0 : 1
        const bDef = b.defaultFor === 'reasoning' ? 0 : 1
        if (aDef !== bDef) return aDef - bDef
        return a.name.localeCompare(b.name)
      })

      res.json(collected.map(({ source: _source, ...rest }) => rest))
    } catch (err: unknown) {
      console.error('[assistant route] /providers failed:', err)
      res.status(500).json({ error: (err as Error).message ?? 'Internal error' })
    }
  })

  // ── POST /api/ai/assistant ────────────────────────────────────────
  router.post('/assistant', async (req: Request, res: Response) => {
    const message = String(req.body?.message ?? '').trim()
    // UUID of an llm_providers row, or undefined to let the registry
    // pick the row tagged defaultFor='reasoning' (or first active row).
    const providerId = req.body?.providerId ? String(req.body.providerId) : undefined

    // ── SSE setup ──────────────────────────────────────────────────
    res.setHeader('Content-Type', 'text/event-stream')
    res.setHeader('Cache-Control', 'no-cache, no-transform')
    res.setHeader('Connection', 'keep-alive')
    res.setHeader('X-Accel-Buffering', 'no')
    res.flushHeaders?.()

    const send = (payload: SsePayload): void => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`)
    }

    // Keepalive comment line — prevents proxies from dropping the
    // connection during long tool calls.
    const heartbeat = setInterval(() => {
      try { res.write(': keepalive\n\n') } catch { /* socket gone */ }
    }, 15_000)
    req.on('close', () => clearInterval(heartbeat))

    try {
      if (!message) {
        send({ type: 'error', message: 'Empty message.' })
      } else {
        await runAgent(message, send, {
          identity: resolveIdentity(req),
          conversationId: String(req.headers['x-conversation-id'] ?? ''),
          providerId,
          history: Array.isArray(req.body?.history) ? req.body.history : [],
        })
      }
    } catch (err: unknown) {
      send({ type: 'error', message: (err as Error).message })
    } finally {
      send({ type: 'end' })
      clearInterval(heartbeat)
      res.end()
    }
  })

  return router
}

interface AgentContext {
  identity: ResolvedIdentity
  conversationId: string
  /** UUID of an llm_providers row, or undefined for the tenant default. */
  providerId: string | undefined
  history: AIMessage[]
}

async function runAgent(
  message: string,
  send: (p: SsePayload) => void,
  ctx: AgentContext,
): Promise<void> {
  // Compose the initial message list. System first, then prior turns,
  // then the new user message.
  const messages: AIMessage[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...ctx.history,
    { role: 'user', content: message },
  ]

  // Snapshot tools visible to this caller — filtered by their scopes.
  // Each tool surfaces its inputSchema directly to the model.
  //
  // Claude (and most providers) restrict tool names to `[a-zA-Z0-9_-]`.
  // Our internal naming is dot-namespaced (`view.open`,
  // `skill.contacts.find_contacts`, `ui.act`), so we sanitize at the
  // wire boundary: every `.` → `_DOT_`, with a reverse map kept locally
  // so tool_use callbacks can find the canonical name to execute.
  const wireToOriginal = new Map<string, string>()
  const sanitize = (name: string): string => {
    const wire = name.replace(/[^a-zA-Z0-9_-]/g, (ch) =>
      ch === '.' ? '_DOT_' : `_x${ch.charCodeAt(0).toString(16)}_`,
    )
    wireToOriginal.set(wire, name)
    return wire
  }
  const tools: AIToolDefinition[] = ToolRegistry.visibleFor(ctx.identity).map((t) => ({
    name: sanitize(t.name),
    description: t.description,
    inputSchema: t.inputSchema,
  }))

  // Resolve the LLM adapter ONCE per agent run. When the providerId
  // matches a `builder_providers` row, we use that — same path the
  // builder module uses. Otherwise fall back to LLMProviderRegistry
  // (the unified llm_providers catalog) so legacy setups keep working.
  let builderAdapter: AIProviderInterface | null = null
  if (ctx.providerId) {
    const BuilderProvider = getBuilderProviderModel()
    if (BuilderProvider) {
      try {
        const row: any = await BuilderProvider.findById(ctx.providerId).catch(() => null)
        if (row) builderAdapter = await adapterForBuilderRow(BuilderProvider, row)
      } catch (e) {
        console.error('[assistant route] builder_providers resolve failed:', e)
      }
    }
  }

  for (let round = 0; round < MAX_AGENT_ROUNDS; round++) {
    const pendingCalls: Array<{ id: string; name: string; input: Record<string, unknown> }> = []
    let textOpen = false
    let currentTool: { id: string; name: string; inputJson: string } | null = null

    try {
      const streamArgs = {
        messages,
        tools,
        stream: true as const,
        attribution: {
          tenantId: ctx.identity.tenantId,
          userId:   ctx.identity.userId,
        },
      }
      const iterator = builderAdapter
        ? builderAdapter.stream(streamArgs)
        : LLMProviderRegistry.stream(ctx.providerId, streamArgs)
      for await (const chunk of iterator) {
        switch (chunk.type) {
          case 'text': {
            if (!textOpen) {
              send({ type: 'block', block: { type: 'text', text: '' } })
              textOpen = true
            }
            if (chunk.content) send({ type: 'text_delta', text: chunk.content })
            break
          }
          case 'tool_use_start': {
            const id = String(chunk.toolCallId ?? `c_${Date.now()}`)
            const wireName = String(chunk.toolName ?? '')
            // Map the sanitized wire name back to our canonical
            // dotted name so ToolRegistry.execute() can find it.
            const name = wireToOriginal.get(wireName) ?? wireName
            currentTool = { id, name, inputJson: '' }
            send({ type: 'block', block: { type: 'tool_call', id, tool: name, args: {} } })
            break
          }
          case 'tool_use_input': {
            if (currentTool && chunk.toolInput) currentTool.inputJson += chunk.toolInput
            break
          }
          case 'tool_use_end': {
            if (currentTool) {
              const input = safeParseJson(currentTool.inputJson) ?? {}
              pendingCalls.push({ id: currentTool.id, name: currentTool.name, input })
              currentTool = null
            }
            break
          }
          case 'message_done':
            break
          case 'error': {
            const friendly = humanizeLlmError(chunk.error ?? 'LLM error')
            send({ type: 'block', block: { type: 'error', message: friendly } })
            return
          }
        }
      }
    } catch (err: unknown) {
      const rawMessage = (err as Error).message ?? String(err)
      const friendly = humanizeLlmError(rawMessage)

      // Round-0 + "no provider configured" is a setup problem, not an
      // upstream failure — keep the chatty fallback that nudges the
      // user toward the provider settings AND runs the demo path so
      // the panel is testable.
      const looksLikeMissingProvider = /no.+provider|provider.+not.+found|no.+active.+llm/i.test(rawMessage)
      if (round === 0 && looksLikeMissingProvider) {
        send({
          type: 'block',
          block: {
            type: 'text',
            text:
              `${friendly} ` +
              `Add a provider in the Builder app (builder_providers) or the AI app (llm_providers), then try again. ` +
              `Meanwhile, try "show invoices" to see an artifact open on the right.`,
          },
        })
        await demoFallback(message, send, ctx)
        return
      }
      send({ type: 'block', block: { type: 'error', message: friendly } })
      return
    }

    // No tool calls this round → assistant turn finished.
    if (pendingCalls.length === 0) return

    // Resolve original ↔ wire names for each pending call so the next
    // round echoes Claude the SAME (sanitized) names it gave us, while
    // ToolRegistry still receives the canonical dotted names.
    const wireNameFor = (originalName: string): string => {
      for (const [wire, original] of wireToOriginal.entries()) {
        if (original === originalName) return wire
      }
      // Tool wasn't in our catalog (LLM hallucinated) — pass through.
      return originalName
    }

    // Persist the assistant's tool-use intent for the next round.
    messages.push({
      role: 'assistant',
      content: '',
      toolUses: pendingCalls.map((c) => ({
        id: c.id,
        name: wireNameFor(c.name),
        input: c.input,
      })),
    })

    // Execute each call, stream results back, feed them into history.
    for (const call of pendingCalls) {
      const result = await ToolRegistry.execute(call.name, call.input, {
        identity: ctx.identity,
        conversationId: ctx.conversationId,
      })

      send({
        type: 'block',
        block: {
          type: 'tool_result',
          callId: call.id,
          ok: result.ok,
          summary: result.summary,
          error: result.error,
        },
      })
      if (result.artifact) send({ type: 'artifact', artifact: result.artifact })
      // Live cursor actions — forward one SSE event per step so the
      // client overlay animates them in order. Tools that don't drive
      // UI omit the field entirely (no-op). Defensively normalize any
      // field_* shortcuts so the client only sees the wire-canonical
      // shape (the cursor overlay doesn't know about field_*).
      if (Array.isArray(result.uiActions)) {
        const { normalizeUiAction } = await import('../services/ToolRegistry.js')
        const normalized: any[] = []
        for (const raw of result.uiActions) normalizeUiAction(raw, normalized)
        for (const action of normalized) send({ type: 'ui_action', action })
      }

      messages.push({
        role: 'tool',
        toolCallId: call.id,
        // Same sanitization on the return path — Claude matches
        // tool_result.tool_name against the tool catalog it saw.
        toolName: wireNameFor(call.name),
        content: JSON.stringify({
          ok: result.ok,
          summary: result.summary,
          data: result.data,
          error: result.error,
        }),
      })
    }
    // Loop continues — feed tool results back to the LLM next round.
  }

  send({
    type: 'block',
    block: { type: 'text', text: `Reached the max of ${MAX_AGENT_ROUNDS} agent rounds. Stopping here.` },
  })
}

// ── Helpers ─────────────────────────────────────────────────────────

function resolveIdentity(_req: Request): ResolvedIdentity {
  // TODO: replace with real session middleware. For now dev-anon with
  // no scopes (so scoped tools like record:delete are filtered out).
  return { userId: 'dev', tenantId: 'dev', scopes: [] }
}

function safeParseJson(s: string): Record<string, unknown> | null {
  if (!s.trim()) return null
  try { return JSON.parse(s) } catch { return null }
}

/**
 * humanizeLlmError — turn upstream LLM provider errors into copy a
 * non-technical user can act on.
 *
 * Providers (Claude/OpenAI/etc.) tend to leak raw JSON error envelopes
 * with `type: rate_limit_error`, status codes, full provider URLs,
 * etc. Showing that in the chat reads like a crash. We pattern-match
 * on the most common failure shapes and rewrite them; anything we
 * don't recognise falls through to a generic "Yahya can't reach the
 * model right now" message with the original error tucked in
 * parentheses for support.
 */
function humanizeLlmError(raw: string): string {
  const text = String(raw ?? '').trim()
  if (!text) return 'Yahya hit an unknown problem talking to the AI model.'

  const lower = text.toLowerCase()

  // ── Rate / quota / billing limits ──
  if (/rate_limit_error|rate.?limit|429|too many requests/.test(lower)) {
    return "You've hit your AI usage limit for the moment. Upgrade your plan or wait a minute, then try again."
  }
  if (/insufficient_quota|credit.?balance|out of credits|payment_required|402/.test(lower)) {
    return "Your AI account is out of credits. Add billing in your provider's console (Anthropic / OpenAI), then try again."
  }

  // ── Auth ──
  if (/invalid.?api.?key|authentication_error|unauthorized|401/.test(lower)) {
    return "Yahya's API key isn't accepted. Update the provider's key in the Builder app (or AI providers) and retry."
  }
  if (/permission|forbidden|403/.test(lower)) {
    return "Your API key doesn't have permission for this model. Check the provider settings."
  }

  // ── Bad request shape ──
  if (/invalid_request_error|400/.test(lower)) {
    // Lift the embedded `message` if present — the JSON looks like:
    //   {"type":"error","error":{"type":"invalid_request_error","message":"…"}}
    const m = text.match(/"message":"([^"]+)"/)
    return `The request to the AI model was rejected${m ? `: ${m[1]}` : ''}.`
  }

  // ── Network / upstream ──
  if (/timeout|timed out|etimedout|econnreset|fetch failed|network/.test(lower)) {
    return 'Yahya timed out waiting for the AI model. Try again in a moment.'
  }
  if (/overloaded_error|service_unavailable|503|502|500/.test(lower)) {
    return 'The AI model is briefly overloaded. Try again in a moment.'
  }

  // ── Setup / no provider ──
  if (/no.+provider|provider.+not.+found|no.+active.+llm/i.test(text)) {
    return 'No AI provider configured yet.'
  }

  // Fallback — short generic line; raw kept in parens for triage.
  const short = text.length > 200 ? text.slice(0, 200) + '…' : text
  return `Yahya can't reach the AI model right now (${short}).`
}

// ── Demo fallback (no LLM provider configured) ─────────────────────
async function demoFallback(
  message: string,
  send: (p: SsePayload) => void,
  ctx: { identity: ResolvedIdentity; conversationId: string },
): Promise<void> {
  const lower = message.toLowerCase()
  if (lower.startsWith('show ')) {
    const target = message.slice(5).trim()
    const callId = `c_${Date.now()}`
    send({ type: 'block', block: { type: 'tool_call', id: callId, tool: 'view.open', args: { model: target } } })
    const result = await ToolRegistry.execute('view.open', { model: target }, ctx)
    send({
      type: 'block',
      block: { type: 'tool_result', callId, ok: result.ok, summary: result.summary, error: result.error },
    })
    if (result.artifact) send({ type: 'artifact', artifact: result.artifact })
  }
}
