import type { AIProviderInterface, AICompletionOptions, AICompletionResult, AIStreamChunk, AIMessage, AIToolDefinition } from '../AIProviderService'

export class OpenAIProvider implements AIProviderInterface {
  readonly providerName = 'openai'

  constructor(
    private apiKey: string,
    private model: string,
    private defaultMaxTokens: number = 4096,
    private defaultTemperature: number = 0.7,
    private baseUrl: string = 'https://api.openai.com'
  ) {}

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    const messages = this.formatMessages(options.messages)

    const body: any = {
      model: this.model,
      max_tokens: options.maxTokens || this.defaultMaxTokens,
      temperature: options.temperature ?? this.defaultTemperature,
      messages,
    }

    if (options.tools?.length) {
      body.tools = options.tools.map(t => this.formatTool(t))
    }

    const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const error = await response.text()
      throw new Error(`OpenAI API error (${response.status}): ${error}`)
    }

    const data = await response.json() as any
    const choice = data.choices?.[0]

    const content = choice?.message?.content || ''
    const toolCalls: AICompletionResult['toolCalls'] = []

    if (choice?.message?.tool_calls) {
      for (const tc of choice.message.tool_calls) {
        toolCalls.push({
          id: tc.id,
          name: tc.function.name,
          input: JSON.parse(tc.function.arguments || '{}'),
        })
      }
    }

    return {
      content,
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
    const messages = this.formatMessages(options.messages)

    const body: any = {
      model: this.model,
      max_tokens: options.maxTokens || this.defaultMaxTokens,
      temperature: options.temperature ?? this.defaultTemperature,
      messages,
      stream: true,
      stream_options: { include_usage: true },
    }

    if (options.tools?.length) {
      body.tools = options.tools.map(t => this.formatTool(t))
    }

    const response = await fetch(`${this.baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const error = await response.text()
      yield { type: 'error', error: `OpenAI API error (${response.status}): ${error}` }
      return
    }

    const reader = response.body?.getReader()
    if (!reader) return

    const decoder = new TextDecoder()
    let buffer = ''
    const activeTools = new Map<number, { id: string; name: string; args: string }>()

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
          if (jsonStr === '[DONE]') continue
          if (!jsonStr) continue

          try {
            const event = JSON.parse(jsonStr)
            const delta = event.choices?.[0]?.delta

            if (delta?.content) {
              yield { type: 'text', content: delta.content }
            }

            if (delta?.tool_calls) {
              for (const tc of delta.tool_calls) {
                const idx = tc.index ?? 0
                if (tc.id) {
                  activeTools.set(idx, { id: tc.id, name: tc.function?.name || '', args: '' })
                  yield { type: 'tool_use_start', toolCallId: tc.id, toolName: tc.function?.name }
                }
                if (tc.function?.arguments) {
                  const tool = activeTools.get(idx)
                  if (tool) {
                    tool.args += tc.function.arguments
                    yield { type: 'tool_use_input', toolInput: tc.function.arguments }
                  }
                }
              }
            }

            // Check for finish
            if (event.choices?.[0]?.finish_reason) {
              for (const [, tool] of activeTools) {
                yield { type: 'tool_use_end', toolCallId: tool.id, toolName: tool.name, toolInput: tool.args }
              }
              activeTools.clear()
            }

            // Usage in final chunk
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
          } catch {
            // Skip malformed JSON
          }
        }
      }
    } finally {
      reader.releaseLock()
    }
  }

  async validateConnection(): Promise<boolean> {
    const result = await this.complete({
      messages: [{ role: 'user', content: 'Say "ok"' }],
      maxTokens: 10,
    })
    return result.content.length > 0
  }

  // ─── Helpers ────────────────────────────────────────────────

  private formatMessages(messages: AIMessage[]): any[] {
    const formatted: any[] = []

    for (const msg of messages) {
      if (msg.role === 'system') {
        formatted.push({ role: 'system', content: msg.content })
      } else if (msg.role === 'assistant' && msg.toolUses?.length) {
        // Assistant message with tool calls — OpenAI requires tool_calls array
        formatted.push({
          role: 'assistant',
          content: msg.content || null,
          tool_calls: msg.toolUses.map(tu => ({
            id: tu.id,
            type: 'function',
            function: {
              name: tu.name,
              arguments: JSON.stringify(tu.input),
            },
          })),
        })
      } else if (msg.role === 'tool') {
        formatted.push({
          role: 'tool',
          tool_call_id: msg.toolCallId || '',
          content: msg.content,
        })
      } else {
        formatted.push({ role: msg.role, content: msg.content })
      }
    }

    return formatted
  }

  private formatTool(tool: AIToolDefinition): any {
    return {
      type: 'function',
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.inputSchema,
      },
    }
  }
}
