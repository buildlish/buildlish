/**
 * Compatibility shim — the canonical LLM provider layer now lives in
 * `@buildlish/module-ai`.
 *
 * Existing builder code still imports `AIProviderService`,
 * `AIProviderInterface`, `AICompletionOptions`, etc. from here. This
 * file re-exports those names from the new home so the migration
 * doesn't require updating every call site at once.
 *
 * New code should import directly from `@buildlish/module-ai`.
 */

import {
  LLMProviderRegistry,
  type AIMessage,
  type AIToolDefinition,
  type AICompletionOptions,
  type AICompletionResult,
  type AIStreamChunk,
  type AIProviderInterface,
} from '@buildlish/module-ai'

import { BuilderProvider } from '../models/BuilderProvider.model'

export type {
  AIMessage,
  AIToolDefinition,
  AICompletionOptions,
  AICompletionResult,
  AIStreamChunk,
  AIProviderInterface,
}

/**
 * Builder-flavoured facade over LLMProviderRegistry that preserves the
 * existing call shape (`AIProviderService.complete(providerId, opts)`)
 * and continues to track usage on the `builder_providers` table.
 *
 * Resolution: when `providerId` references a `builder_providers` row,
 * we look up the API key via `BuilderProvider.getDecryptedKey()` and
 * call the adapter directly. When it references an `llm_providers`
 * row, we defer entirely to LLMProviderRegistry. Either way the
 * caller doesn't need to know which table the id came from.
 */
export class AIProviderService {
  static async getProvider(providerId?: string): Promise<AIProviderInterface> {
    if (providerId) {
      const builderRow = await BuilderProvider.findById(providerId).catch(() => null)
      if (builderRow) return this.resolveBuilderRow(builderRow)
    }
    return LLMProviderRegistry.resolve(providerId || null)
  }

  static async complete(
    providerId: string | undefined,
    options: AICompletionOptions,
  ): Promise<AICompletionResult> {
    if (providerId) {
      const builderRow = await BuilderProvider.findById(providerId).catch(() => null)
      if (builderRow) {
        const adapter = await this.resolveBuilderRow(builderRow)
        const result = await adapter.complete(options)
        BuilderProvider.trackUsage(providerId, result.tokensUsed.total).catch(() => {})
        return result
      }
    }
    return LLMProviderRegistry.complete(providerId, options)
  }

  static async *stream(
    providerId: string | undefined,
    options: AICompletionOptions,
  ): AsyncGenerator<AIStreamChunk> {
    if (providerId) {
      const builderRow = await BuilderProvider.findById(providerId).catch(() => null)
      if (builderRow) {
        const adapter = await this.resolveBuilderRow(builderRow)
        let totalTokens = 0
        for await (const chunk of adapter.stream(options)) {
          if (chunk.tokensUsed?.total) totalTokens = chunk.tokensUsed.total
          yield chunk
        }
        if (totalTokens > 0) BuilderProvider.trackUsage(providerId, totalTokens).catch(() => {})
        return
      }
    }
    yield* LLMProviderRegistry.stream(providerId, options)
  }

  static clearCache(): void {
    LLMProviderRegistry.clearCache()
  }

  /**
   * Bridge a legacy `builder_providers` row through the ai-module
   * registry by hand-constructing the adapter. The registry already
   * has factories for each kind, so we reuse them — the only thing
   * the legacy row needs to provide is the decrypted key.
   */
  private static async resolveBuilderRow(record: any): Promise<AIProviderInterface> {
    if (!record.isActive) {
      throw new Error(`AI provider "${record.name}" is not active.`)
    }
    const apiKey = await BuilderProvider.getDecryptedKey(record.id)
    if (!apiKey && record.provider !== 'ollama') {
      throw new Error(`Could not decrypt API key for provider "${record.name}".`)
    }

    const kindMap: Record<string, string> = {
      claude: 'claude',
      openai: 'openai',
      custom: 'custom',
    }
    const kind = kindMap[record.provider]
    if (!kind || !LLMProviderRegistry.hasKind(kind)) {
      throw new Error(`Unknown provider kind "${record.provider}".`)
    }
    // The registry's factory map is keyed by `kind`; reach in to
    // construct an adapter without persisting a temporary LlmProvider
    // row. This keeps the legacy table fully functional during the
    // transition.
    return (LLMProviderRegistry as any).factories.get(kind)({
      apiKey: apiKey || '',
      model: record.model,
      maxTokens: Number(record.maxTokens) || 16384,
      temperature: Number(record.temperature) || 0.7,
      baseUrl: record.baseUrl ?? null,
      options: record.options ?? null,
    })
  }
}
