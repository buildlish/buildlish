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
 * OpenAI Chat Completions provider.
 *
 * Speaks v1/chat/completions with the function-calling extension.
 * The harness's `AIMessage.toolUses[]` maps to OpenAI's `tool_calls`
 * and back; the only awkward bit is the system role being a single
 * top-level field on Claude but a normal message on OpenAI, which
 * formatMessages() handles.
 */
export class OpenAIProvider implements AIProviderInterface {
  readonly providerName: string = 'openai'
  readonly model: string
  private apiKey: string
  private defaultMaxTokens: number
  private defaultTemperature: number
  private baseUrl: string

  constructor(args: LLMProviderConstructorArgs) {
    if (!args.apiKey) throw new Error('OpenAIProvider requires an API key.')
    this.apiKey = args.apiKey
    this.model = args.model || 'gpt-4o'
    this.defaultMaxTokens = args.maxTokens || 4096
    this.defaultTemperature = args.temperature ?? 0.7
    this.baseUrl = args.baseUrl || 'https://api.openai.com'
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    const body: any = {
      model: this.model,
      messages: this.formatMessages(options.messages),
      max_tokens: options.maxTokens || this.defaultMaxTokens,
      temperature: Number(options.temperature ?? this.defaultTemperature),
    }
    if (options.tools?.length) {
      body.tools = options.tools.map(t => this.formatTool(t))
      body.tool_choice = 'auto'
    }

    const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    })
    if (!response.ok) {
      throw new Error(`OpenAI API error (${response.status}): ${await response.text()}`)
    }
    const data = await response.json() as any
    const choice = data.choices?.[0]
    const message = choice?.message || {}
    const toolCalls = (message.tool_calls || []).map((c: any) => ({
      id: c.id,
      name: c.function?.name,
      input: this.tryParse(c.function?.arguments || '{}'),
    }))
    return {
      content: message.content || '',
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      tokensUsed: {
        input: data.usage?.prompt_tokens || 0,
        output: data.usage?.completion_tokens || 0,
        total: data.usage?.total_tokens || 0,
      },
      finishReason: choice?.finish_reason === 'tool_calls' ? 'tool_use' : 'end_turn',
    }
  }

  async *stream(options: AICompletionOptions): AsyncGenerator<AIStreamChunk> {
    const body: any = {
      model: this.model,
      messages: this.formatMessages(options.messages),
      max_tokens: options.maxTokens || this.defaultMaxTokens,
      temperature: Number(options.temperature ?? this.defaultTemperature),
      stream: true,
    }
    if (options.tools?.length) {
      body.tools = options.tools.map(t => this.formatTool(t))
      body.tool_choice = 'auto'
    }

    const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify(body),
    })
    if (!response.ok) {
      yield { type: 'error', error: `OpenAI API error (${response.status}): ${await response.text()}` }
      return
    }

    const reader = response.body?.getReader()
    if (!reader) return
    const decoder = new TextDecoder()
    let buffer = ''
    const toolAccumulators = new Map<number, { id?: string; name?: string; input: string }>()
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
            const delta = event.choices?.[0]?.delta
            if (!delta) continue
            if (delta.content) yield { type: 'text', content: delta.content }
            if (delta.tool_calls?.length) {
              for (const tc of delta.tool_calls) {
                const idx = tc.index ?? 0
                let acc = toolAccumulators.get(idx)
                if (!acc) {
                  acc = { input: '' }
                  toolAccumulators.set(idx, acc)
                }
                if (tc.id) acc.id = tc.id
                if (tc.function?.name) {
                  acc.name = tc.function.name
                  yield { type: 'tool_use_start', toolCallId: acc.id || '', toolName: acc.name }
                }
                if (tc.function?.arguments) {
                  acc.input += tc.function.arguments
                  yield { type: 'tool_use_input', toolInput: tc.function.arguments }
                }
              }
            }
            const finishReason = event.choices?.[0]?.finish_reason
            if (finishReason) {
              for (const [, acc] of toolAccumulators) {
                if (acc.id && acc.name) yield { type: 'tool_use_end', toolCallId: acc.id, toolName: acc.name, toolInput: acc.input }
              }
              if (event.usage) {
                yield {
                  type: 'message_done',
                  tokensUsed: {
                    input: event.usage.prompt_tokens || 0,
                    output: event.usage.completion_tokens || 0,
                    total: event.usage.total_tokens || 0,
                  },
                }
              }
            }
          } catch { /* malformed SSE chunk */ }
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

  private formatMessages(messages: AIMessage[]): any[] {
    const out: any[] = []
    for (const msg of messages) {
      if (!msg) continue
      if (msg.role === 'tool') {
        out.push({ role: 'tool', tool_call_id: msg.toolCallId || '', content: msg.content })
      } else if (msg.role === 'assistant' && msg.toolUses?.length) {
        out.push({
          role: 'assistant',
          content: msg.content || null,
          tool_calls: msg.toolUses.map(tu => ({
            id: tu.id,
            type: 'function',
            function: { name: tu.name, arguments: JSON.stringify(tu.input) },
          })),
        })
      } else {
        out.push({ role: msg.role, content: msg.content })
      }
    }
    return out
  }

  private formatTool(tool: AIToolDefinition): any {
    return {
      type: 'function',
      function: { name: tool.name, description: tool.description, parameters: tool.inputSchema },
    }
  }

  private tryParse(s: string): any {
    try { return JSON.parse(s) } catch { return {} }
  }
}
