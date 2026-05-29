/**
 * ComposerEngine — turns a natural-language prompt into a MosaicMessage.
 *
 *   - Dynamic tool loop: LLM may call tools (any number of round-trips)
 *     before producing the final Mosaic answer.
 *   - Provider-agnostic via LLMClient.
 *   - No hard dep on MCP — built-in tools cover any registered model.
 *   - Optional MCP bridge for per-model tool surfacing.
 *   - Streaming end-to-end via async iterator.
 *
 *   const result = await engine.compose({ prompt: 'show overdue invoices' })
 *   for await (const chunk of engine.stream({ prompt })) yield chunk
 */

import { logger, getActiveTraceparent } from '../index'
import { parseMosaic, type MosaicMessage } from '../mosaic'
import { LLMClient, type LLMMessage, type LLMRequest, type LLMToolCall } from './LLMClient'
import { getComposerTool, listComposerTools, type ComposerToolContext } from './tools'
import { buildMosaicSystemPrompt, type SystemPromptOptions } from './systemPrompt'

export interface ComposeOptions {
  /** User's natural-language prompt. */
  prompt?: string
  /** Or a tool-call result coming back from the UI (skip the prompt). */
  toolCall?: { name: string; args: any }
  /** Prior conversation (role/content pairs). */
  history?: Array<{ role: 'user' | 'assistant'; content: string }>
  /** Model override. */
  model?: string
  /** Temperature override. */
  temperature?: number
  /** Limit how many tool round-trips the LLM may take before being
   *  forced to emit a final Mosaic message. Default 6. */
  maxToolHops?: number
  /** Subset of registered tools to expose this call. Default: all. */
  toolNameFilter?: (name: string) => boolean
  /** Tenant + user context passed to every tool handler. */
  toolContext?: ComposerToolContext
  /** Override / augment the system prompt. */
  systemPrompt?: SystemPromptOptions | string
}

export interface ComposeResult {
  message: MosaicMessage
  toolCalls: Array<{ name: string; args: any; result: any; ms: number }>
  hops: number
  raw?: string
  stopReason: string
}

export interface ComposerEngineOptions {
  llm?: LLMClient
  /** Defaults applied to every compose call. */
  defaults?: Partial<ComposeOptions>
}

export type ComposerStreamChunk =
  | { type: 'text'; delta: string }
  | { type: 'tool_start'; name: string; args: any; toolCallId: string }
  | { type: 'tool_result'; name: string; result: any; toolCallId: string; ms: number }
  | { type: 'message'; message: MosaicMessage }
  | { type: 'done'; result: ComposeResult }
  | { type: 'error'; error: string }

export class ComposerEngine {
  private llm: LLMClient
  constructor(opts: ComposerEngineOptions = {}) {
    this.llm = opts.llm || new LLMClient()
    this.defaults = opts.defaults || {}
  }
  private defaults: Partial<ComposeOptions>

  /** One-shot, non-streaming. */
  async compose(options: ComposeOptions): Promise<ComposeResult> {
    const opts = { ...this.defaults, ...options }
    const { request, ctx } = this.prepare(opts)
    const traceparent = getActiveTraceparent()
    logger.info(`[composer] start (traceparent=${traceparent})`)

    const toolCalls: ComposeResult['toolCalls'] = []
    let hops = 0
    const messages = [...request.messages]
    let lastText = ''
    let stop = 'other'

    const maxHops = opts.maxToolHops ?? 6
    while (hops < maxHops) {
      const res = await this.llm.complete({ ...request, messages })
      lastText = res.text || lastText
      stop = res.stopReason
      if (res.toolCalls.length === 0) break

      // Execute tools, append both the assistant tool_use AND tool_result
      messages.push({ role: 'assistant', content: res.text || '', toolCalls: res.toolCalls })
      for (const tc of res.toolCalls) {
        const started = Date.now()
        const result = await this.runTool(tc, ctx)
        toolCalls.push({ name: tc.name, args: tc.arguments, result, ms: Date.now() - started })
        messages.push({
          role: 'tool',
          toolCallId: tc.id,
          name: tc.name,
          content: typeof result === 'string' ? result : JSON.stringify(result),
        })
      }
      hops++
    }

    const message = parseMosaic(lastText)
    return { message, toolCalls, hops, raw: lastText, stopReason: stop }
  }

  /**
   * Streaming variant. Emits incremental text chunks, tool lifecycle
   * events, and a final `done` event with the full result. Caller may
   * forward chunks as SSE / NDJSON to the client.
   */
  async *stream(options: ComposeOptions): AsyncIterable<ComposerStreamChunk> {
    const opts = { ...this.defaults, ...options }
    const { request, ctx } = this.prepare(opts)
    const toolCalls: ComposeResult['toolCalls'] = []
    const messages = [...request.messages]
    let lastText = ''
    let stop: ComposeResult['stopReason'] = 'other'
    const maxHops = opts.maxToolHops ?? 6

    try {
      for (let hops = 0; hops < maxHops; hops++) {
        let bufText = ''
        const pendingTools: LLMToolCall[] = []

        for await (const chunk of this.llm.stream({ ...request, messages })) {
          if (chunk.type === 'text') {
            bufText += chunk.textDelta || ''
            yield { type: 'text', delta: chunk.textDelta || '' }
          } else if (chunk.type === 'tool_call' && chunk.toolCall) {
            pendingTools.push(chunk.toolCall)
            yield { type: 'tool_start', name: chunk.toolCall.name, args: chunk.toolCall.arguments, toolCallId: chunk.toolCall.id }
          } else if (chunk.type === 'done') {
            stop = chunk.stopReason || 'end'
          }
        }
        lastText = bufText || lastText

        if (pendingTools.length === 0) break

        // Append the assistant turn that issued these tool calls, then execute each + append tool results.
        messages.push({ role: 'assistant', content: bufText, toolCalls: pendingTools })
        for (const tc of pendingTools) {
          const started = Date.now()
          const result = await this.runTool(tc, ctx)
          const ms = Date.now() - started
          toolCalls.push({ name: tc.name, args: tc.arguments, result, ms })
          yield { type: 'tool_result', name: tc.name, result, toolCallId: tc.id, ms }
          messages.push({
            role: 'tool',
            toolCallId: tc.id,
            name: tc.name,
            content: typeof result === 'string' ? result : JSON.stringify(result),
          })
        }
      }

      const message = parseMosaic(lastText)
      yield { type: 'message', message }
      yield { type: 'done', result: { message, toolCalls, hops: toolCalls.length, raw: lastText, stopReason: stop } }
    } catch (e: any) {
      logger.error('[composer] stream failed', e)
      yield { type: 'error', error: e?.message || String(e) }
    }
  }

  // ── internals ────────────────────────────────────────────────────────

  private prepare(opts: ComposeOptions): { request: LLMRequest; ctx: ComposerToolContext } {
    const tools = listComposerTools()
      .filter((t) => !opts.toolNameFilter || opts.toolNameFilter(t.name))
      .map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema }))

    const sysOpts: SystemPromptOptions =
      typeof opts.systemPrompt === 'string'
        ? { preamble: opts.systemPrompt }
        : (opts.systemPrompt || {})
    const system = buildMosaicSystemPrompt({
      ...sysOpts,
      toolNames: tools.map((t) => t.name),
    })

    const messages: LLMMessage[] = []
    for (const h of opts.history || []) {
      messages.push({ role: h.role, content: h.content })
    }
    if (opts.toolCall) {
      messages.push({
        role: 'user',
        content: `Tool result from the UI: ${opts.toolCall.name} called with ${JSON.stringify(opts.toolCall.args)}. Continue.`,
      })
    } else if (opts.prompt) {
      messages.push({ role: 'user', content: opts.prompt })
    }

    return {
      request: {
        system,
        messages,
        tools,
        model: opts.model,
        temperature: opts.temperature ?? 0.3,
        forceTool: 'auto',
      },
      ctx: opts.toolContext || {},
    }
  }

  private async runTool(tc: LLMToolCall, ctx: ComposerToolContext): Promise<any> {
    const tool = getComposerTool(tc.name)
    if (!tool) return { error: `Tool not registered: ${tc.name}` }
    try {
      const result = await tool.handler(tc.arguments || {}, ctx)
      return result
    } catch (e: any) {
      logger.warn(`[composer] tool "${tc.name}" failed: ${e?.message || e}`)
      return { error: e?.message || String(e) }
    }
  }
}
