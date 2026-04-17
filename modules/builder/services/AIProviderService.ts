// ─── AI Provider Interfaces ───────────────────────────────────

export interface AIMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  toolName?: string
  toolCallId?: string
  toolInput?: any
  /** For assistant messages that include tool calls (used to reconstruct proper API format) */
  toolUses?: Array<{ id: string; name: string; input: any }>
}

export interface AIToolDefinition {
  name: string
  description: string
  inputSchema: Record<string, any>
}

export interface AICompletionOptions {
  messages: AIMessage[]
  maxTokens?: number
  temperature?: number
  tools?: AIToolDefinition[]
  stream?: boolean
}

export interface AICompletionResult {
  content: string
  toolCalls?: Array<{
    id: string
    name: string
    input: Record<string, any>
  }>
  tokensUsed: {
    input: number
    output: number
    total: number
  }
  finishReason: 'end_turn' | 'tool_use' | 'max_tokens' | 'stop'
}

export interface AIStreamChunk {
  type: 'text' | 'tool_use_start' | 'tool_use_input' | 'tool_use_end' | 'message_done' | 'error'
  content?: string
  toolCallId?: string
  toolName?: string
  toolInput?: string
  tokensUsed?: { input: number; output: number; total: number }
  error?: string
}

export interface AIProviderInterface {
  readonly providerName: string
  complete(options: AICompletionOptions): Promise<AICompletionResult>
  stream(options: AICompletionOptions): AsyncGenerator<AIStreamChunk>
  validateConnection(): Promise<boolean>
}

// ─── Provider Factory ─────────────────────────────────────────

import { BuilderProvider } from '../models/BuilderProvider.model'

export class AIProviderService {
  private static providerCache = new Map<string, AIProviderInterface>()

  static async getProvider(providerId?: string): Promise<AIProviderInterface> {
    // Resolve provider record
    let record: any
    if (providerId) {
      record = await BuilderProvider.findById(providerId)
    } else {
      record = await BuilderProvider.getDefaultProvider()
    }

    if (!record) {
      throw new Error('No AI provider configured. Please add one in Builder > Configuration > AI Providers.')
    }

    if (!record.isActive) {
      throw new Error(`AI provider "${record.name}" is not active.`)
    }

    // Check cache
    const cacheKey = record.id
    if (this.providerCache.has(cacheKey)) {
      return this.providerCache.get(cacheKey)!
    }

    // Decrypt API key
    const apiKey = await BuilderProvider.getDecryptedKey(record.id)
    if (!apiKey) {
      throw new Error(`Could not decrypt API key for provider "${record.name}".`)
    }

    // Instantiate provider
    let provider: AIProviderInterface
    switch (record.provider) {
      case 'claude': {
        const { ClaudeProvider } = await import('./providers/ClaudeProvider.js')
        provider = new ClaudeProvider(apiKey, record.model, Number(record.maxTokens) || 16384, Number(record.temperature) || 0.7, record.baseUrl)
        break
      }
      case 'openai': {
        const { OpenAIProvider } = await import('./providers/OpenAIProvider.js')
        provider = new OpenAIProvider(apiKey, record.model, Number(record.maxTokens) || 16384, Number(record.temperature) || 0.7, record.baseUrl)
        break
      }
      case 'custom': {
        const { CustomProvider } = await import('./providers/CustomProvider.js')
        provider = new CustomProvider(apiKey, record.model, Number(record.maxTokens) || 16384, Number(record.temperature) || 0.7, record.baseUrl, record.headers, record.options)
        break
      }
      default:
        throw new Error(`Unknown provider type: ${record.provider}`)
    }

    this.providerCache.set(cacheKey, provider)
    return provider
  }

  static async complete(providerId: string | undefined, options: AICompletionOptions): Promise<AICompletionResult> {
    const provider = await this.getProvider(providerId)
    const result = await provider.complete(options)

    // Track usage
    if (providerId) {
      await BuilderProvider.trackUsage(providerId, result.tokensUsed.total).catch(() => {})
    }

    return result
  }

  static async *stream(providerId: string | undefined, options: AICompletionOptions): AsyncGenerator<AIStreamChunk> {
    const provider = await this.getProvider(providerId)
    let totalTokens = 0

    for await (const chunk of provider.stream(options)) {
      if (chunk.tokensUsed) {
        totalTokens = chunk.tokensUsed.total
      }
      yield chunk
    }

    // Track usage after stream completes
    if (providerId && totalTokens > 0) {
      await BuilderProvider.trackUsage(providerId, totalTokens).catch(() => {})
    }
  }

  static clearCache(): void {
    this.providerCache.clear()
  }
}
