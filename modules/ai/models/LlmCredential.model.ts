import { BaseModel, Model } from '@buildlish/core'

/**
 * LlmCredential — encrypted secret bound to an LlmProvider.
 *
 * Kept in a separate table from LlmProvider so the provider row can
 * be readable by anyone with `llm_providers.read` (e.g. the agent
 * UX) without leaking secrets. Only the `ai.credentials.use`
 * permission grants the right to decrypt — enforced in
 * `LLMProviderRegistry.resolve()`.
 *
 * `kind` parallels how the credential is materialised at call time:
 *   - api_key: a bearer token sent in `Authorization: Bearer ...`
 *   - oauth:   refresh-token-based; refresh handled by the provider adapter
 *   - none:    self-hosted / local provider needs no secret
 */
@Model({
  tableName: 'llm_credentials',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'Encrypted API key or OAuth bundle for an LlmProvider.',
    module: 'ai',
    nameField: 'label',
    summaryFields: ['label', 'kind', 'isActive'],
    // Secrets must never appear in tool descriptions or AI-context payloads.
    hidden: false,
    approvalRequired: ['create', 'update', 'delete'],
  },
})
export class LlmCredential extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    providerId: { type: 'uuid', required: true, reference: { table: 'llm_providers', onDelete: 'CASCADE' } },
    label: { type: 'string', length: 200, help: 'Optional label when multiple credentials map to the same provider (e.g. dev / prod keys).' },
    kind: { type: 'enum', enum: ['api_key', 'oauth', 'none'], default: 'api_key' },

    // Encrypted at rest via the platform's existing crypto layer. The
    // plaintext never enters memory outside LLMProviderRegistry.resolve().
    secretEncrypted: { type: 'text', help: 'Ciphertext blob; decrypted only at provider-call time.' },

    isActive: { type: 'boolean', default: true },
    expiresAt: { type: 'timestamptz', help: 'For OAuth bundles or rotation policies.' },
    lastUsedAt: { type: 'timestamptz' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [{ columns: ['providerId'] }, { columns: ['isActive'] }]
}
