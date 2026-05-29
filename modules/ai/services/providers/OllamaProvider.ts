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
 * Ollama provider — local-first inference for self-hosted deployments.
 *
 * Speaks the OpenAI-compatible /v1/chat/completions endpoint Ollama
 * exposes since 0.4, so the format logic mirrors OpenAIProvider. No
 * API key is required for the default localhost binding; baseUrl can
 * point at a remote box. Useful as a free fallback or for "we never
 * send your data to a cloud" deployments.
 */
export class OllamaProvider implements AIProviderInterface {
  readonly providerName = 'ollama'
  readonly model: string
  private defaultMaxTokens: number
  private defaultTemperature: number
  private baseUrl: string

  constructor(args: LLMProviderConstructorArgs) {
    this.model = args.model || 'llama3.1'
    this.defaultMaxTokens = args.maxTokens || 4096
    this.defaultTemperature = args.temperature ?? 0.7
    this.baseUrl = args.baseUrl || 'http://localhost:11434'
  }

  async complete(options: AICompletionOptions): Promise<AICompletionResult> {
    const body: any = {
      model: this.model,
      messages: this.formatMessages(options.messages),
      stream: false,
      options: {
        temperature: Number(options.temperature ?? this.defaultTemperature),
        num_predict: options.maxTokens || this.defaultMaxTokens,
      },
    }
    if (options.tools?.length) body.tools = options.tools.map(t => this.formatTool(t))

    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!response.ok) {
      throw new Error(`Ollama error (${response.status}): ${await response.text()}`)
    }
    const data = await response.json() as any
    const message = data.message || {}
    const toolCalls = (message.tool_calls || []).map((c: any, i: number) => ({
      id: `${c.id || `call_${i}`}`,
      name: c.function?.name,
      input: c.function?.arguments || {},
    }))
    return {
      content: message.content || '',
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
      tokensUsed: {
        input: data.prompt_eval_count || 0,
        output: data.eval_count || 0,
        total: (data.prompt_eval_count || 0) + (data.eval_count || 0),
      },
      finishReason: toolCalls.length > 0 ? 'tool_use' : 'end_turn',
    }
  }

  async *stream(_options: AICompletionOptions): AsyncGenerator<AIStreamChunk> {
    // Ollama supports streaming via /api/chat with stream:true; the
    // event shape differs enough that we keep this minimal and fall
    // back to complete() for now. Callers that need real streaming on
    // local models should subclass.
    const r = await this.complete(_options)
    yield { type: 'text', content: r.content }
    yield { type: 'message_done', tokensUsed: r.tokensUsed }
  }

  async validateConnection(): Promise<boolean> {
    try {
      const r = await fetch(`${this.baseUrl}/api/tags`)
      return r.ok
    } catch { return false }
  }

  private formatMessages(messages: AIMessage[]): any[] {
    return messages.filter(Boolean).map(m => ({
      role: m.role === 'tool' ? 'tool' : m.role,
      content: m.content,
    }))
  }

  private formatTool(tool: AIToolDefinition): any {
    return {
      type: 'function',
      function: { name: tool.name, description: tool.description, parameters: tool.inputSchema },
    }
  }
}
