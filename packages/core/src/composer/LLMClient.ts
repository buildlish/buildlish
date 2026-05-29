/**
 * LLMClient — provider-agnostic chat-completion client with native tool-use.
 *
 * One interface, four providers (so the user can swap models without
 * touching ComposerEngine):
 *
 *   - anthropic      → Claude (claude-opus-4-7, claude-sonnet-4-6, ...)
 *   - openai         → GPT-5/4o (https://api.openai.com/v1/chat/completions)
 *   - openai_compatible → any OpenAI-compatible endpoint (OpenRouter,
 *                         Together, Groq, Mistral, vLLM, Ollama, etc.)
 *   - mock           → for tests
 *
 * Provider auto-detected from `model` prefix or env, overridable per call.
 *
 * Native `fetch` only — zero SDK dependencies, easy to maintain.
 */

import { logger } from '../logger'

export type LLMRole = 'system' | 'user' | 'assistant' | 'tool'

export interface LLMMessage {
  role: LLMRole
  content: string | LLMContentPart[]
  /** Filled by the LLM when it requests a tool call. */
  toolCalls?: LLMToolCall[]
  /** Set on `role: 'tool'` messages to indicate which call this is the result of. */
  toolCallId?: string
  name?: string
}

export type LLMContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; imageUrl: string }
  | { type: 'tool_use'; id: string; name: string; input: any }
  | { type: 'tool_result'; toolUseId: string; content: string; isError?: boolean }

export interface LLMToolCall {
  id: string
  name: string
  arguments: any
}

export interface LLMTool {
  name: string
  description: string
  /** JSON-schema for the tool's input. */
  inputSchema: Record<string, any>
}

export interface LLMRequest {
  messages: LLMMessage[]
  system?: string
  tools?: LLMTool[]
  model?: string
  temperature?: number
  maxTokens?: number
  /** When true, the call returns an async iterator of streaming chunks. */
  stream?: boolean
  /** Force a specific tool — Anthropic + OpenAI both support this. */
  forceTool?: string | 'auto' | 'any' | 'none'
}

export interface LLMResponse {
  text: string
  toolCalls: LLMToolCall[]
  stopReason: 'end' | 'max_tokens' | 'tool_use' | 'other'
  raw?: any
  usage?: { inputTokens?: number; outputTokens?: number }
}

export interface LLMStreamChunk {
  type: 'text' | 'tool_call' | 'done'
  textDelta?: string
  toolCall?: LLMToolCall
  stopReason?: LLMResponse['stopReason']
}

export interface LLMClientOptions {
  provider?: 'anthropic' | 'openai' | 'openai_compatible' | 'mock'
  baseUrl?: string
  apiKey?: string
  defaultModel?: string
  /** Extra headers (Anthropic version, OpenRouter referrer, etc.). */
  headers?: Record<string, string>
}

// ─── Provider auto-detection ────────────────────────────────────────────

function detectProvider(model: string | undefined, override?: LLMClientOptions['provider']): NonNullable<LLMClientOptions['provider']> {
  if (override) return override
  if (!model) return (process.env.LLM_PROVIDER as any) || 'anthropic'
  if (/^claude/i.test(model)) return 'anthropic'
  if (/^gpt|^o[1-4]|^chatgpt/i.test(model)) return 'openai'
  if (/^(mistral|llama|qwen|deepseek|gemma|groq|together)/i.test(model)) return 'openai_compatible'
  return (process.env.LLM_PROVIDER as any) || 'anthropic'
}

function defaultModel(provider: string): string {
  if (provider === 'anthropic') return process.env.ANTHROPIC_MODEL || 'claude-opus-4-7'
  if (provider === 'openai') return process.env.OPENAI_MODEL || 'gpt-5'
  return process.env.LLM_MODEL || 'gpt-4o-mini'
}

function defaultBaseUrl(provider: string, override?: string): string {
  if (override) return override
  if (provider === 'anthropic') return process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com'
  if (provider === 'openai') return process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1'
  return process.env.LLM_BASE_URL || 'https://api.openai.com/v1'
}

function defaultApiKey(provider: string, override?: string): string {
  if (override) return override
  if (provider === 'anthropic') return process.env.ANTHROPIC_API_KEY || ''
  if (provider === 'openai') return process.env.OPENAI_API_KEY || ''
  return process.env.LLM_API_KEY || ''
}

// ─── Client ─────────────────────────────────────────────────────────────

export class LLMClient {
  constructor(private opts: LLMClientOptions = {}) {}

  async complete(req: LLMRequest): Promise<LLMResponse> {
    const provider = detectProvider(req.model, this.opts.provider)
    if (provider === 'mock') return mockComplete(req)
    const model = req.model || this.opts.defaultModel || defaultModel(provider)
    if (provider === 'anthropic') return this.anthropicComplete({ ...req, model })
    return this.openaiComplete({ ...req, model }, provider)
  }

  /**
   * Streaming variant. Yields `LLMStreamChunk` objects as they arrive.
   * Aggregates the final response so callers don't need to maintain state.
   */
  async *stream(req: LLMRequest): AsyncIterable<LLMStreamChunk> {
    const provider = detectProvider(req.model, this.opts.provider)
    if (provider === 'mock') {
      const r = await mockComplete(req)
      yield { type: 'text', textDelta: r.text }
      for (const tc of r.toolCalls) yield { type: 'tool_call', toolCall: tc }
      yield { type: 'done', stopReason: r.stopReason }
      return
    }
    const model = req.model || this.opts.defaultModel || defaultModel(provider)
    if (provider === 'anthropic') {
      yield* this.anthropicStream({ ...req, model })
    } else {
      yield* this.openaiStream({ ...req, model }, provider)
    }
  }

  // ── Anthropic ───────────────────────────────────────────────────────

  private async anthropicComplete(req: LLMRequest & { model: string }): Promise<LLMResponse> {
    const body = this.buildAnthropicBody(req, false)
    const res = await fetch(`${defaultBaseUrl('anthropic', this.opts.baseUrl)}/v1/messages`, {
      method: 'POST',
      headers: this.anthropicHeaders(),
      body: JSON.stringify(body),
    })
    if (!res.ok) throw new Error(`Anthropic error ${res.status}: ${await res.text()}`)
    const json: any = await res.json()
    const text = (json.content || []).filter((p: any) => p.type === 'text').map((p: any) => p.text).join('')
    const toolCalls: LLMToolCall[] = (json.content || [])
      .filter((p: any) => p.type === 'tool_use')
      .map((p: any) => ({ id: p.id, name: p.name, arguments: p.input }))
    return {
      text,
      toolCalls,
      stopReason: mapStopReason(json.stop_reason),
      raw: json,
      usage: json.usage ? { inputTokens: json.usage.input_tokens, outputTokens: json.usage.output_tokens } : undefined,
    }
  }

  private async *anthropicStream(req: LLMRequest & { model: string }): AsyncIterable<LLMStreamChunk> {
    const body = this.buildAnthropicBody(req, true)
    const res = await fetch(`${defaultBaseUrl('anthropic', this.opts.baseUrl)}/v1/messages`, {
      method: 'POST',
      headers: this.anthropicHeaders(),
      body: JSON.stringify(body),
    })
    if (!res.ok || !res.body) throw new Error(`Anthropic stream error ${res.status}`)

    const toolBuffers = new Map<number, { id: string; name: string; jsonStr: string }>()
    for await (const event of parseSSE(res.body)) {
      const data = safeJson(event.data)
      if (!data) continue
      if (data.type === 'content_block_start' && data.content_block?.type === 'text') {
        // nothing yet
      } else if (data.type === 'content_block_start' && data.content_block?.type === 'tool_use') {
        toolBuffers.set(data.index, { id: data.content_block.id, name: data.content_block.name, jsonStr: '' })
      } else if (data.type === 'content_block_delta' && data.delta?.type === 'text_delta') {
        yield { type: 'text', textDelta: data.delta.text }
      } else if (data.type === 'content_block_delta' && data.delta?.type === 'input_json_delta') {
        const buf = toolBuffers.get(data.index)
        if (buf) buf.jsonStr += data.delta.partial_json
      } else if (data.type === 'content_block_stop') {
        const buf = toolBuffers.get(data.index)
        if (buf) {
          const args = buf.jsonStr ? safeJson(buf.jsonStr) || {} : {}
          yield { type: 'tool_call', toolCall: { id: buf.id, name: buf.name, arguments: args } }
        }
      } else if (data.type === 'message_stop' || data.type === 'message_delta') {
        const reason = data.delta?.stop_reason || data.stop_reason
        if (data.type === 'message_stop') yield { type: 'done', stopReason: mapStopReason(reason) }
      }
    }
  }

  private buildAnthropicBody(req: LLMRequest & { model: string }, stream: boolean) {
    const body: any = {
      model: req.model,
      max_tokens: req.maxTokens || 4096,
      messages: req.messages.filter((m) => m.role !== 'system').map(toAnthropicMessage),
    }
    if (req.system) body.system = req.system
    if (req.temperature !== undefined) body.temperature = req.temperature
    if (req.tools && req.tools.length > 0) {
      body.tools = req.tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema }))
      if (req.forceTool && req.forceTool !== 'auto') {
        body.tool_choice =
          req.forceTool === 'none' ? { type: 'none' } :
          req.forceTool === 'any'  ? { type: 'any' } :
          { type: 'tool', name: req.forceTool }
      }
    }
    if (stream) body.stream = true
    return body
  }

  private anthropicHeaders(): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      'x-api-key': defaultApiKey('anthropic', this.opts.apiKey),
      'anthropic-version': '2023-06-01',
      ...(this.opts.headers || {}),
    }
  }

  // ── OpenAI / OpenAI-compatible ───────────────────────────────────────

  private async openaiComplete(req: LLMRequest & { model: string }, provider: string): Promise<LLMResponse> {
    const body = this.buildOpenAIBody(req, false)
    const res = await fetch(`${defaultBaseUrl(provider, this.opts.baseUrl)}/chat/completions`, {
      method: 'POST',
      headers: this.openaiHeaders(provider),
      body: JSON.stringify(body),
    })
    if (!res.ok) throw new Error(`${provider} error ${res.status}: ${await res.text()}`)
    const json: any = await res.json()
    const choice = json.choices?.[0]
    const text = choice?.message?.content || ''
    const toolCalls: LLMToolCall[] = (choice?.message?.tool_calls || []).map((t: any) => ({
      id: t.id,
      name: t.function?.name,
      arguments: safeJson(t.function?.arguments) || {},
    }))
    return {
      text,
      toolCalls,
      stopReason: mapStopReason(choice?.finish_reason),
      raw: json,
      usage: json.usage ? { inputTokens: json.usage.prompt_tokens, outputTokens: json.usage.completion_tokens } : undefined,
    }
  }

  private async *openaiStream(req: LLMRequest & { model: string }, provider: string): AsyncIterable<LLMStreamChunk> {
    const body = this.buildOpenAIBody(req, true)
    const res = await fetch(`${defaultBaseUrl(provider, this.opts.baseUrl)}/chat/completions`, {
      method: 'POST',
      headers: this.openaiHeaders(provider),
      body: JSON.stringify(body),
    })
    if (!res.ok || !res.body) throw new Error(`${provider} stream error ${res.status}`)

    const toolBuffers = new Map<number, { id: string; name: string; argsStr: string }>()
    for await (const event of parseSSE(res.body)) {
      if (event.data === '[DONE]') {
        for (const buf of toolBuffers.values()) {
          yield { type: 'tool_call', toolCall: { id: buf.id, name: buf.name, arguments: safeJson(buf.argsStr) || {} } }
        }
        yield { type: 'done', stopReason: 'end' }
        return
      }
      const data = safeJson(event.data)
      if (!data) continue
      const delta = data.choices?.[0]?.delta
      if (!delta) continue
      if (delta.content) yield { type: 'text', textDelta: delta.content }
      if (delta.tool_calls) {
        for (const t of delta.tool_calls) {
          if (!toolBuffers.has(t.index)) {
            toolBuffers.set(t.index, { id: t.id || '', name: t.function?.name || '', argsStr: '' })
          }
          const buf = toolBuffers.get(t.index)!
          if (t.id) buf.id = t.id
          if (t.function?.name) buf.name = t.function.name
          if (t.function?.arguments) buf.argsStr += t.function.arguments
        }
      }
    }
  }

  private buildOpenAIBody(req: LLMRequest & { model: string }, stream: boolean) {
    const messages: any[] = []
    if (req.system) messages.push({ role: 'system', content: req.system })
    for (const m of req.messages) {
      if (m.role === 'system') { messages.push({ role: 'system', content: contentToText(m.content) }); continue }
      if (m.role === 'tool') {
        messages.push({ role: 'tool', tool_call_id: m.toolCallId, content: contentToText(m.content) })
        continue
      }
      if (m.toolCalls && m.toolCalls.length > 0) {
        messages.push({
          role: m.role,
          content: contentToText(m.content) || null,
          tool_calls: m.toolCalls.map((t) => ({
            id: t.id, type: 'function',
            function: { name: t.name, arguments: typeof t.arguments === 'string' ? t.arguments : JSON.stringify(t.arguments) },
          })),
        })
      } else {
        messages.push({ role: m.role, content: contentToText(m.content) })
      }
    }
    const body: any = {
      model: req.model,
      messages,
      max_tokens: req.maxTokens || 4096,
    }
    if (req.temperature !== undefined) body.temperature = req.temperature
    if (req.tools && req.tools.length > 0) {
      body.tools = req.tools.map((t) => ({
        type: 'function',
        function: { name: t.name, description: t.description, parameters: t.inputSchema },
      }))
      if (req.forceTool && req.forceTool !== 'auto') {
        body.tool_choice =
          req.forceTool === 'none' ? 'none' :
          req.forceTool === 'any'  ? 'required' :
          { type: 'function', function: { name: req.forceTool } }
      }
    }
    if (stream) body.stream = true
    return body
  }

  private openaiHeaders(_provider: string): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${defaultApiKey('openai', this.opts.apiKey)}`,
      ...(this.opts.headers || {}),
    }
  }
}

// ─── Helpers ────────────────────────────────────────────────────────────

function toAnthropicMessage(m: LLMMessage): any {
  if (m.role === 'tool') {
    return {
      role: 'user',
      content: [{ type: 'tool_result', tool_use_id: m.toolCallId, content: contentToText(m.content), is_error: false }],
    }
  }
  if (m.toolCalls && m.toolCalls.length > 0) {
    const parts: any[] = []
    const text = contentToText(m.content)
    if (text) parts.push({ type: 'text', text })
    for (const t of m.toolCalls) parts.push({ type: 'tool_use', id: t.id, name: t.name, input: t.arguments })
    return { role: m.role === 'assistant' ? 'assistant' : 'user', content: parts }
  }
  return { role: m.role === 'assistant' ? 'assistant' : 'user', content: contentToText(m.content) }
}

function contentToText(c: string | LLMContentPart[]): string {
  if (typeof c === 'string') return c
  return c.map((p) => (p as any).text || (p as any).content || '').join('')
}

function mapStopReason(r: any): LLMResponse['stopReason'] {
  if (!r) return 'other'
  if (r === 'end_turn' || r === 'stop') return 'end'
  if (r === 'max_tokens' || r === 'length') return 'max_tokens'
  if (r === 'tool_use' || r === 'tool_calls') return 'tool_use'
  return 'other'
}

function safeJson<T = any>(s: string | undefined | null): T | null {
  if (!s) return null
  try { return JSON.parse(s) } catch { return null }
}

async function* parseSSE(body: ReadableStream<Uint8Array>): AsyncIterable<{ event?: string; data: string }> {
  const reader = body.getReader()
  const dec = new TextDecoder()
  let buf = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buf += dec.decode(value, { stream: true })
    let idx: number
    while ((idx = buf.indexOf('\n\n')) >= 0) {
      const chunk = buf.slice(0, idx)
      buf = buf.slice(idx + 2)
      const ev: { event?: string; data: string } = { data: '' }
      for (const line of chunk.split('\n')) {
        if (line.startsWith('event:')) ev.event = line.slice(6).trim()
        else if (line.startsWith('data:')) ev.data += (ev.data ? '\n' : '') + line.slice(5).trim()
      }
      if (ev.data) yield ev
    }
  }
}

// ─── Mock provider (for tests + local-dev without API keys) ─────────────

async function mockComplete(req: LLMRequest): Promise<LLMResponse> {
  logger.info('[llm] mock provider — no API call made')
  const lastUser = [...req.messages].reverse().find((m) => m.role === 'user')
  return {
    text: `(mock) You said: ${typeof lastUser?.content === 'string' ? lastUser.content : '...'}`,
    toolCalls: [],
    stopReason: 'end',
  }
}
