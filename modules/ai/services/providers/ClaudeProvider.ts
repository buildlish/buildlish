import type {
  AIProviderInterface,
  AICompletionOptions,
  AICompletionResult,
  AIStreamChunk,
  AIMessage,
  AIToolDefinition,
  LLMProviderConstructorArgs,
} from '../types'

/**
 * Anthropic Claude provider.
 *
 * Speaks the public messages API directly via fetch — no SDK
 * dependency, so the harness stays slim. Translates between the
 * harness's normalised `AIMessage` shape (which mirrors the Claude
 * tool-use envelope closely anyway) and Claude's content-block
 * structure.
 */
export class ClaudeProvider implements AIProviderInterface {
  readonly providerName = 'claude'
  readonly model: string
  private apiKey: string
  private defaultMaxTokens: number
  private defaultTemperature: number
  private baseUrl: string

  constructor(args: LLMProviderConstructorArgs) {
    if (!args.apiKey) throw new Error('ClaudeProvider requires an API key.')
    this.apiKey = args.apiKey
    this.model = args.model || 'claude-sonnet-4-6'
    this.defaultMaxTokens = args.maxTokens || 4096
    this.defaultTemperature = args.temperature ?? 0.7
    this.baseUrl = args.baseUrl || 'https://api.anthropic.com'
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    const { system, messages } = this.formatMessages(options.messages)
    const body: any = {
      model: this.model,
      max_tokens: options.maxTokens || this.defaultMaxTokens,
      temperature: Number(options.temperature ?? this.defaultTemperature),
      messages,
    }
    // Prompt caching — Claude lets us mark a stable prefix as cacheable
    // for 90% discount on subsequent calls within ~5min. The harness's
    // system prompt (domain prompt + memories) is stable across the
    // tool-use loop, so we mark it. Same for the tool catalog.
    if (system) {
      body.system = [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }]
    }
    if (options.tools?.length) {
      const formatted = options.tools.map(t => this.formatTool(t))
      // Mark the last tool as cacheable — Anthropic caches everything
      // up to and including the marker, so one marker on the tail
      // covers the whole catalog without per-tool overhead.
      if (formatted.length > 0) {
        const last = formatted[formatted.length - 1]
        last.cache_control = { type: 'ephemeral' }
      }
      body.tools = formatted
    }

    const response = await fetch(`${this.baseUrl}/v1/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(body),
    })
    if (!response.ok) {
      const error = await response.text()
      throw new Error(`Claude API error (${response.status}): ${error}`)
    }
    const data = await response.json() as any

    let content = ''
    const toolCalls: AICompletionResult['toolCalls'] = []
    for (const block of data.content || []) {
      if (block.type === 'text') content += block.text
      else if (block.type === 'tool_use') toolCalls.push({ id: block.id, name: block.name, input: block.input })
    }

    return {
      content,
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      tokensUsed: {
        input: data.usage?.input_tokens || 0,
        output: data.usage?.output_tokens || 0,
        total: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0),
      },
      finishReason: data.stop_reason === 'tool_use' ? 'tool_use' : 'end_turn',
    }
  }

  async *stream(options: AICompletionOptions): AsyncGenerator<AIStreamChunk> {
    const { system, messages } = this.formatMessages(options.messages)
    const body: any = {
      model: this.model,
      max_tokens: options.maxTokens || this.defaultMaxTokens,
      temperature: Number(options.temperature ?? this.defaultTemperature),
      messages,
      stream: true,
    }
    if (system) {
      body.system = [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }]
    }
    if (options.tools?.length) {
      const formatted = options.tools.map(t => this.formatTool(t))
      if (formatted.length > 0) {
        const last = formatted[formatted.length - 1]
        last.cache_control = { type: 'ephemeral' }
      }
      body.tools = formatted
    }

    const response = await fetch(`${this.baseUrl}/v1/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify(body),
    })
    if (!response.ok) {
      yield { type: 'error', error: `Claude API error (${response.status}): ${await response.text()}` }
      return
    }

    const reader = response.body?.getReader()
    if (!reader) return
    const decoder = new TextDecoder()
    let buffer = ''
    let currentToolId = ''
    let currentToolName = ''
    let toolInputAccumulator = ''

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const jsonStr = line.slice(6).trim()
          if (!jsonStr || jsonStr === '[DONE]') continue
          try {
            const event = JSON.parse(jsonStr)
            switch (event.type) {
              case 'content_block_start':
                if (event.content_block?.type === 'tool_use') {
                  currentToolId = event.content_block.id
                  currentToolName = event.content_block.name
                  toolInputAccumulator = ''
                  yield { type: 'tool_use_start', toolCallId: currentToolId, toolName: currentToolName }
                }
                break
              case 'content_block_delta':
                if (event.delta?.type === 'text_delta') yield { type: 'text', content: event.delta.text }
                else if (event.delta?.type === 'input_json_delta') {
                  toolInputAccumulator += event.delta.partial_json
                  yield { type: 'tool_use_input', toolInput: event.delta.partial_json }
                }
                break
              case 'content_block_stop':
                if (currentToolName) {
                  yield { type: 'tool_use_end', toolCallId: currentToolId, toolName: currentToolName, toolInput: toolInputAccumulator }
                  currentToolId = ''; currentToolName = ''; toolInputAccumulator = ''
                }
                break
              case 'message_delta':
                if (event.usage) {
                  yield {
                    type: 'message_done',
                    tokensUsed: {
                      input: event.usage.input_tokens || 0,
                      output: event.usage.output_tokens || 0,
                      total: (event.usage.input_tokens || 0) + (event.usage.output_tokens || 0),
                    },
                  }
                }
                break
            }
          } catch { /* skip malformed JSON */ }
        }
      }
    } finally {
      reader.releaseLock()
    }
  }

  async validateConnection(): Promise<boolean> {
    const r = await this.complete({ messages: [{ role: 'user', content: 'ping' }], maxTokens: 5 })
    return r.content.length > 0
  }

  private formatMessages(messages: AIMessage[]): { system: string | undefined; messages: any[] } {
    let system: string | undefined
    const formatted: any[] = []
    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i]
      if (!msg) continue
      if (msg.role === 'system') {
        system = (system ? system + '\n\n' : '') + msg.content
      } else if (msg.role === 'assistant' && msg.toolUses?.length) {
        const content: any[] = []
        if (msg.content) content.push({ type: 'text', text: msg.content })
        for (const tu of msg.toolUses) content.push({ type: 'tool_use', id: tu.id, name: tu.name, input: tu.input })
        formatted.push({ role: 'assistant', content })
      } else if (msg.role === 'tool') {
        const toolResults: any[] = [{ type: 'tool_result', tool_use_id: msg.toolCallId || '', content: msg.content }]
        while (i + 1 < messages.length && messages[i + 1]?.role === 'tool') {
          i++
          const next = messages[i]
          if (next) toolResults.push({ type: 'tool_result', tool_use_id: next.toolCallId || '', content: next.content })
        }
        formatted.push({ role: 'user', content: toolResults })
      } else {
        formatted.push({ role: msg.role, content: msg.content })
      }
    }
    return { system, messages: formatted }
  }

  private formatTool(tool: AIToolDefinition): any {
    return { name: tool.name, description: tool.description, input_schema: tool.inputSchema }
  }
}
