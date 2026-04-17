import type { AIProviderInterface, AICompletionOptions, AICompletionResult, AIStreamChunk, AIMessage } from '../AIProviderService'

export class CustomProvider implements AIProviderInterface {
  readonly providerName = 'custom'

  constructor(
    private apiKey: string,
    private model: string,
    private defaultMaxTokens: number = 4096,
    private defaultTemperature: number = 0.7,
    private baseUrl: string = '',
    private customHeaders: Record<string, string> = {},
    private options: Record<string, any> = {}
  ) {
    if (!baseUrl) throw new Error('Custom provider requires a base URL')
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    const requestFormat = this.options?.requestFormat || 'openai'
    const body = this.buildRequestBody(options, requestFormat)

    const response = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
        ...this.customHeaders,
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const error = await response.text()
      throw new Error(`Custom provider error (${response.status}): ${error}`)
    }

    const data = await response.json() as any
    return this.parseResponse(data, requestFormat)
  }

  async *stream(options: AICompletionOptions): AsyncGenerator<AIStreamChunk> {
    const requestFormat = this.options?.requestFormat || 'openai'
    const body = this.buildRequestBody(options, requestFormat)
    body.stream = true

    const response = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
        ...this.customHeaders,
      },
      body: JSON.stringify(body),
    })

    if (!response.ok) {
      const error = await response.text()
      yield { type: 'error', error: `Custom provider error (${response.status}): ${error}` }
      return
    }

    const reader = response.body?.getReader()
    if (!reader) return

    const decoder = new TextDecoder()
    let buffer = ''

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
          if (jsonStr === '[DONE]') {
            yield { type: 'message_done' }
            continue
          }
          if (!jsonStr) continue

          try {
            const event = JSON.parse(jsonStr)
            const content = event.choices?.[0]?.delta?.content || event.delta?.text || ''
            if (content) {
              yield { type: 'text', content }
            }
          } catch {
            // Skip malformed
          }
        }
      }
    } finally {
      reader.releaseLock()
    }
  }

  async validateConnection(): Promise<boolean> {
    try {
      const result = await this.complete({
        messages: [{ role: 'user', content: 'Say "ok"' }],
        maxTokens: 10,
      })
      return result.content.length > 0
    } catch {
      return false
    }
  }

  // ─── Helpers ────────────────────────────────────────────────

  private buildRequestBody(options: AICompletionOptions, format: string): any {
    const messages = options.messages.map((m: AIMessage) => ({
      role: m.role,
      content: m.content,
    }))

    return {
      model: this.model,
      messages,
      max_tokens: options.maxTokens || this.defaultMaxTokens,
      temperature: options.temperature ?? this.defaultTemperature,
    }
  }

  private parseResponse(data: any, format: string): AICompletionResult {
    // Try OpenAI-compatible format first
    const content = data.choices?.[0]?.message?.content || data.content?.[0]?.text || data.text || ''

    return {
      content,
      tokensUsed: {
        input: data.usage?.prompt_tokens || data.usage?.input_tokens || 0,
        output: data.usage?.completion_tokens || data.usage?.output_tokens || 0,
        total: data.usage?.total_tokens || 0,
      },
      finishReason: 'end_turn',
    }
  }
}
