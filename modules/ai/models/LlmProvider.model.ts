import { BaseModel, Model } from '@buildlish/core'

/**
 * LlmProvider — a configured LLM endpoint (Claude, OpenAI, Ollama,
 * Azure OpenAI, a self-hosted vLLM box, anything that speaks the
 * messages+tools shape).
 *
 * The `kind` field is the lookup key into LLMProviderRegistry. Any
 * module can register a new kind at boot, so this table doubles as
 * the user-facing "which providers are available" surface and the
 * developer-facing "which adapters are wired in" surface.
 *
 * `defaultFor` lets a tenant promote one provider to be the default
 * for a given purpose without writing the id everywhere — e.g. "use
 * this one for agent reasoning, this one for embeddings."
 */
@Model({
  tableName: 'llm_providers',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A configured LLM provider (e.g. an Anthropic Claude or OpenAI account) usable by agents and skills.',
    module: 'ai',
    nameField: 'name',
    summaryFields: ['name', 'kind', 'model', 'isActive', 'defaultFor'],
  },
})
export class LlmProvider extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200, help: 'Human-readable label shown in the UI' },
    kind: {
      type: 'enum',
      enum: ['claude', 'openai', 'azure_openai', 'ollama', 'custom'],
      required: true,
      help: 'Lookup key into LLMProviderRegistry; modules can register additional kinds.',
    },
    model: { type: 'string', length: 100, help: 'Model identifier sent to the provider (e.g. claude-sonnet-4-6, gpt-4o)' },
    baseUrl: { type: 'string', length: 500, help: 'Override endpoint — empty uses the provider SDK default' },

    isActive: { type: 'boolean', default: true },
    defaultFor: {
      type: 'enum',
      enum: ['reasoning', 'embeddings', 'cheap', 'vision', null],
      help: 'When set, this provider is chosen automatically for that purpose if no explicit id is passed.',
    },

    maxTokens: { type: 'integer', default: 16384 },
    temperature: { type: 'decimal', default: 0.7 },
    options: { type: 'jsonb', help: 'Provider-specific knobs (top_p, headers, etc.)' },

    totalTokensUsed: { type: 'bigint', default: 0, help: 'Lifetime counter for cost attribution.' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['kind'] },
    { columns: ['isActive'] },
    { columns: ['defaultFor'] },
  ]
}
