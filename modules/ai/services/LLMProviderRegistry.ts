import type {
  AIProviderInterface,
  AICompletionOptions,
  AICompletionResult,
  AIStreamChunk,
  LLMProviderFactory,
} from './types'
import { LlmProvider } from '../models/LlmProvider.model'
import { LlmCredential } from '../models/LlmCredential.model'
import { LangfuseTracer } from './LangfuseTracer'
import { BusinessMetrics } from '@buildlish/core'

/**
 * LLMProviderRegistry — the pluggable LLM layer.
 *
 * Adapters are registered by `kind` (the same value stored on
 * `LlmProvider.kind`). The default kinds (`claude`, `openai`,
 * `custom`, `ollama`) ship with this module. Any third-party module
 * can register more — e.g. an `aws_bedrock` adapter in a module that
 * lives under `modules/aws/ai/providers/`.
 *
 * Call shape:
 *
 *   LLMProviderRegistry.register('aws_bedrock', (args) => new BedrockAdapter(args))
 *
 *   const result = await LLMProviderRegistry.complete({ providerId, options })
 *
 * Credentials never leave this module's memory. The adapter receives
 * the plaintext key only during construction; `resolve()` reads it
 * once and discards the reference after handing it off.
 *
 * Cache: adapter instances are kept in-process by (providerId,
 * credentialId). Clearing the cache is exposed for tests and for
 * rotating credentials without a process restart.
 */
export class LLMProviderRegistry {
  private static factories = new Map<string, LLMProviderFactory>()
  private static adapterCache = new Map<string, AIProviderInterface>()

  /** Register an adapter for a given provider kind. */
  static register(kind: string, factory: LLMProviderFactory): void {
    this.factories.set(kind, factory)
  }

  /** List the kinds an adapter is registered for. */
  static listKinds(): string[] {
    return Array.from(this.factories.keys())
  }

  static hasKind(kind: string): boolean {
    return this.factories.has(kind)
  }

  /**
   * Materialise an AIProviderInterface for a stored LlmProvider id.
   * If `providerId` is omitted, picks the `defaultFor='reasoning'`
   * active provider.
   */
  static async resolve(providerId?: string | null): Promise<AIProviderInterface> {
    let record: any
    if (providerId) {
      record = await LlmProvider.findById(providerId)
    } else {
      const matches: any[] = await LlmProvider.findAll({
        where: { defaultFor: 'reasoning', isActive: true },
        limit: 1,
      } as any)
      record = Array.isArray(matches) && matches.length > 0 ? matches[0] : null
      if (!record) {
        const anyActive: any[] = await LlmProvider.findAll({ where: { isActive: true }, limit: 1 } as any)
        record = Array.isArray(anyActive) && anyActive.length > 0 ? anyActive[0] : null
      }
    }

    if (!record) {
      throw new Error('No active LLM provider configured. Add one in AI → Providers.')
    }
    if (!record.isActive) {
      throw new Error(`LLM provider "${record.name}" is not active.`)
    }

    const factory = this.factories.get(record.kind)
    if (!factory) {
      throw new Error(`No adapter registered for LLM provider kind "${record.kind}". Available: ${this.listKinds().join(', ') || '(none)'}`)
    }

    // Resolve credential. Cache key includes credential id so rotating
    // creds invalidates only the affected adapter.
    let apiKey: string | null = null
    let credentialId = 'no-cred'
    if (record.kind !== 'ollama' && record.kind !== 'custom') {
      const creds: any[] = await LlmCredential.findAll({
        where: { providerId: record.id, isActive: true },
        limit: 1,
      } as any)
      const cred: any = Array.isArray(creds) && creds.length > 0 ? creds[0] : null
      if (!cred) {
        throw new Error(`No active credential for LLM provider "${record.name}".`)
      }
      credentialId = cred.id
      apiKey = await this.decryptCredential(cred)
      if (!apiKey) {
        throw new Error(`Could not decrypt credential for LLM provider "${record.name}".`)
      }
    }

    const cacheKey = `${record.id}::${credentialId}`
    if (this.adapterCache.has(cacheKey)) return this.adapterCache.get(cacheKey)!

    const adapter = factory({
      apiKey,
      model: record.model,
      maxTokens: Number(record.maxTokens) || 16384,
      temperature: Number(record.temperature) || 0.7,
      baseUrl: record.baseUrl ?? null,
      options: record.options ?? null,
    })
    this.adapterCache.set(cacheKey, adapter)
    return adapter
  }

  /**
   * Complete a chat against a provider. Tracks usage on the provider
   * row so the UI can show "tokens used this month."
   *
   * Auto-emits a Langfuse generation event when LANGFUSE_PUBLIC_KEY is
   * configured. Callers that want to nest this generation inside a
   * larger workflow trace can pass `options.langfuseTrace` — when
   * present, no standalone trace is created.
   */
  static async complete(
    providerId: string | undefined,
    options: AICompletionOptions,
  ): Promise<AICompletionResult> {
    const provider = await this.resolve(providerId)
    const startTime = new Date()
    const result = await provider.complete(options)
    if (providerId) {
      // Best-effort — usage tracking shouldn't fail the request.
      LlmProvider.update(providerId, {
        totalTokensUsed: { __raw__: `total_tokens_used + ${Number(result.tokensUsed.total) || 0}` } as any,
      }).catch(() => {})
    }
    // Best-effort Prometheus telemetry — token usage for cost / unit-economics
    // dashboards. Never throws into the request path.
    try {
      BusinessMetrics.recordLlmUsage({
        provider: provider.providerName,
        model: provider.model,
        inputTokens: Number(result.tokensUsed.input) || 0,
        outputTokens: Number(result.tokensUsed.output) || 0,
        status: 'success',
      })
    } catch { /* metrics must never break completion */ }
    // Best-effort observability — Langfuse failures never affect the
    // caller. Standalone trace per call unless a parent was passed.
    if (LangfuseTracer.isEnabled()) {
      const generation = {
        name: 'llm.complete',
        model: provider.model,
        input: options.messages,
        output: result.content,
        usage: result.tokensUsed,
        startTime,
        endTime: new Date(),
      }
      const parent = (options as { langfuseTrace?: ReturnType<typeof LangfuseTracer.startTrace> }).langfuseTrace
      if (parent) {
        parent.generation(generation).catch(() => {})
      } else {
        LangfuseTracer.traceCompletion(
          { name: `llm.complete:${provider.providerName}` },
          generation,
        ).catch(() => {})
      }
    }
    return result
  }

  /**
   * Streaming counterpart. Same Langfuse instrumentation as complete()
   * — emits a single generation at end-of-stream with the accumulated
   * text and final usage.
   */
  static async *stream(
    providerId: string | undefined,
    options: AICompletionOptions,
  ): AsyncGenerator<AIStreamChunk> {
    const provider = await this.resolve(providerId)
    const startTime = new Date()
    let totalTokens = 0
    let inputTokens = 0
    let outputTokens = 0
    let accumulatedText = ''
    for await (const chunk of provider.stream(options)) {
      if (chunk.type === 'text' && chunk.content) accumulatedText += chunk.content
      if (chunk.tokensUsed?.total) totalTokens = chunk.tokensUsed.total
      if (chunk.tokensUsed?.input) inputTokens = chunk.tokensUsed.input
      if (chunk.tokensUsed?.output) outputTokens = chunk.tokensUsed.output
      yield chunk
    }
    if (providerId && totalTokens > 0) {
      LlmProvider.update(providerId, {
        totalTokensUsed: { __raw__: `total_tokens_used + ${totalTokens}` } as any,
      }).catch(() => {})
    }
    if (LangfuseTracer.isEnabled()) {
      const generation = {
        name: 'llm.stream',
        model: provider.model,
        input: options.messages,
        output: accumulatedText,
        usage: { input: inputTokens, output: outputTokens, total: totalTokens },
        startTime,
        endTime: new Date(),
      }
      const parent = (options as { langfuseTrace?: ReturnType<typeof LangfuseTracer.startTrace> }).langfuseTrace
      if (parent) {
        parent.generation(generation).catch(() => {})
      } else {
        LangfuseTracer.traceCompletion(
          { name: `llm.stream:${provider.providerName}` },
          generation,
        ).catch(() => {})
      }
    }
  }

  static clearCache(): void {
    this.adapterCache.clear()
  }

  /**
   * Smart routing — pick the provider best suited for a purpose.
   * Falls back through reasoning → any active provider so callers
   * never have to handle "no cheap provider configured."
   *
   * Use `cheap` for high-volume / low-stakes work (intent
   * classification, embedding-style tasks). Use `reasoning` for the
   * main agent loop. Use `vision` when the input includes images.
   *
   * Tenants without an explicit `defaultFor` mapping fall through to
   * whatever active provider exists — better than throwing in dev
   * environments where only one model is configured.
   */
  static async routeFor(purpose: 'reasoning' | 'cheap' | 'vision' | 'embeddings'): Promise<string | null> {
    try {
      const matches: any[] = await LlmProvider.findAll({
        where: { defaultFor: purpose, isActive: true },
        limit: 1,
      } as any)
      if (Array.isArray(matches) && matches.length > 0) return matches[0].id
      // Cheap falls back to reasoning then any active.
      if (purpose !== 'reasoning') {
        const reasoning: any[] = await LlmProvider.findAll({
          where: { defaultFor: 'reasoning', isActive: true },
          limit: 1,
        } as any)
        if (Array.isArray(reasoning) && reasoning.length > 0) return reasoning[0].id
      }
      const anyActive: any[] = await LlmProvider.findAll({ where: { isActive: true }, limit: 1 } as any)
      if (Array.isArray(anyActive) && anyActive.length > 0) return anyActive[0].id
      return null
    } catch {
      return null
    }
  }

  /**
   * Decrypt a credential blob. Routed through the platform crypto
   * layer when available, otherwise treats the value as plaintext
   * (development-only — production must set BUILDLISH_CRYPTO_KEY).
   */
  private static async decryptCredential(cred: any): Promise<string | null> {
    if (!cred?.secretEncrypted) return null
    try {
      // Late-load so test environments without the crypto module
      // still work — they'll just read plaintext.
      const core: any = await import('@buildlish/core')
      if (core?.decrypt && typeof core.decrypt === 'function') {
        return await core.decrypt(cred.secretEncrypted)
      }
    } catch { /* fall through to plaintext */ }
    return cred.secretEncrypted
  }
}
