import type { AIProviderInterface, AICompletionOptions, AICompletionResult, AIStreamChunk, AIMessage, AIToolDefinition } from '../AIProviderService'

export class ClaudeProvider implements AIProviderInterface {
  readonly providerName = 'claude'

  constructor(
    private apiKey: string,
    private model: string,
    private defaultMaxTokens: number = 4096,
    private defaultTemperature: number = 0.7,
    private baseUrl: string = 'https://api.anthropic.com'
  ) {}

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    const { system, messages } = this.formatMessages(options.messages)

    const temperature = Number(options.temperature ?? this.defaultTemperature)
    const body: any = {
      model: this.model,
      max_tokens: options.maxTokens || this.defaultMaxTokens,
      temperature,
      messages,
    }

    if (system) body.system = system
    if (options.tools?.length) {
      body.tools = options.tools.map(t => this.formatTool(t))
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

    // Extract text content and tool calls
    let content = ''
    const toolCalls: AICompletionResult['toolCalls'] = []

    for (const block of data.content || []) {
      if (block.type === 'text') {
        content += block.text
      } else if (block.type === 'tool_use') {
        toolCalls.push({
          id: block.id,
          name: block.name,
          input: block.input,
        })
      }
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

    if (system) body.system = system
    if (options.tools?.length) {
      body.tools = options.tools.map(t => this.formatTool(t))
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
      yield { type: 'error', error: `Claude API error (${response.status}): ${error}` }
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
                if (event.delta?.type === 'text_delta') {
                  yield { type: 'text', content: event.delta.text }
                } else if (event.delta?.type === 'input_json_delta') {
                  toolInputAccumulator += event.delta.partial_json
                  yield { type: 'tool_use_input', toolInput: event.delta.partial_json }
                }
                break

              case 'content_block_stop':
                if (currentToolName) {
                  yield {
                    type: 'tool_use_end',
                    toolCallId: currentToolId,
                    toolName: currentToolName,
                    toolInput: toolInputAccumulator,
                  }
                  currentToolId = ''
                  currentToolName = ''
                  toolInputAccumulator = ''
                }
                break

              case 'message_delta':
                // Final usage stats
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

  private formatMessages(messages: AIMessage[]): { system: string | undefined; messages: any[] } {
    let system: string | undefined
    const formatted: any[] = []

    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i]

      if (msg.role === 'system') {
        system = (system ? system + '\n\n' : '') + msg.content
      } else if (msg.role === 'assistant' && msg.toolUses?.length) {
        // Assistant message with tool_use blocks — Claude requires content array
        const content: any[] = []
        if (msg.content) {
          content.push({ type: 'text', text: msg.content })
        }
        for (const tu of msg.toolUses) {
          content.push({ type: 'tool_use', id: tu.id, name: tu.name, input: tu.input })
        }
        formatted.push({ role: 'assistant', content })
      } else if (msg.role === 'tool') {
        // Collect consecutive tool messages into a single user message with tool_result blocks
        const toolResults: any[] = [{
          type: 'tool_result',
          tool_use_id: msg.toolCallId || '',
          content: msg.content,
        }]
        while (i + 1 < messages.length && messages[i + 1].role === 'tool') {
          i++
          toolResults.push({
            type: 'tool_result',
            tool_use_id: messages[i].toolCallId || '',
            content: messages[i].content,
          })
        }
        formatted.push({ role: 'user', content: toolResults })
      } else {
        formatted.push({
          role: msg.role,
          content: msg.content,
        })
      }
    }

    return { system, messages: formatted }
  }

  private formatTool(tool: AIToolDefinition): any {
    return {
      name: tool.name,
      description: tool.description,
      input_schema: tool.inputSchema,
    }
  }
}
