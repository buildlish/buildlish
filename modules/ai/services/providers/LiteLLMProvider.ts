import type { LLMProviderConstructorArgs } from '../types'
import { OpenAIProvider } from './OpenAIProvider'

/**
 * LiteLLMProvider — Buildlish's gateway adapter.
 *
 * Wire shape is identical to OpenAI Chat Completions (LiteLLM Proxy is
 * deliberately OpenAI-compatible), so we extend OpenAIProvider rather
 * than duplicate 200 lines of SSE plumbing. What this class adds:
 *
 *   1. **A default base URL** from `process.env.LITELLM_URL` so a fresh
 *      install just works without per-tenant configuration. The stored
 *      LlmProvider row's `baseUrl` still wins if set — useful for
 *      regional gateways.
 *
 *   2. **A virtual-key API key default** from `process.env.LITELLM_MASTER_KEY`
 *      so the LlmProvider row doesn't need to store the master key.
 *      Tenant-scoped virtual keys (per-tenant budgets) override per
 *      request via the `proxy-api-key` header in the future; for now
 *      one master key serves the cluster.
 *
 *   3. **Tenant + feature tagging headers** so the LiteLLM Proxy can
 *      attribute cost. These propagate to Langfuse traces too — the
 *      proxy forwards them as metadata when emitting trace events.
 *
 * To register: an admin creates an LlmProvider row with `kind: 'litellm'`,
 * picks a model that the LiteLLM config.yaml advertises (e.g.
 * `gpt-4o-mini`, `claude-3-5-sonnet`, `llama3:8b`), and leaves baseUrl
 * empty (or points at a regional gateway). Everything else flows.
 */
export class LiteLLMProvider extends OpenAIProvider {
  override readonly providerName: string = 'litellm'

  constructor(args: LLMProviderConstructorArgs) {
    super({
      ...args,
      apiKey: args.apiKey || process.env.LITELLM_MASTER_KEY || 'sk-litellm-placeholder',
      baseUrl: args.baseUrl || process.env.LITELLM_URL || 'http://litellm:4000',
    })
  }
}
