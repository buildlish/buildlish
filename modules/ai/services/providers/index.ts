/**
 * Built-in LLM provider adapters.
 *
 * Any module can register additional providers (e.g. AWS Bedrock,
 * Vertex AI, Azure OpenAI) by calling LLMProviderRegistry.register()
 * during its initialize() phase. The kinds shipped here are the ones
 * a new install will reach for first.
 */
import { LLMProviderRegistry } from '../LLMProviderRegistry'
import { ClaudeProvider } from './ClaudeProvider'
import { OpenAIProvider } from './OpenAIProvider'
import { OllamaProvider } from './OllamaProvider'
import { LiteLLMProvider } from './LiteLLMProvider'

export { ClaudeProvider, OpenAIProvider, OllamaProvider, LiteLLMProvider }

/**
 * Register the built-ins with LLMProviderRegistry. Called once during
 * AiModule.initialize(). Idempotent — safe to call again during hot
 * reload.
 *
 * `litellm` is the recommended default: it points at the self-hosted
 * LiteLLM Proxy and gives us model routing, per-tenant budgets, caching,
 * and Langfuse-compatible cost tracking out of the box. The other kinds
 * stay as escape hatches.
 */
export function registerBuiltinProviders(): void {
  LLMProviderRegistry.register('claude', (args) => new ClaudeProvider(args))
  LLMProviderRegistry.register('openai', (args) => new OpenAIProvider(args))
  LLMProviderRegistry.register('ollama', (args) => new OllamaProvider(args))
  LLMProviderRegistry.register('litellm', (args) => new LiteLLMProvider(args))
  // `custom` is reserved for user-defined OpenAI-compatible endpoints;
  // we register the OpenAI adapter for it so a tenant can point at any
  // OpenAI-API-compatible server (vLLM, LM Studio, Together, etc.).
  LLMProviderRegistry.register('custom', (args) => new OpenAIProvider(args))
}
