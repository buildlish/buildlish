import { BaseModel, Model } from '@buildlish/core'

/**
 * ComposioCredential — the tenant's Composio API key.
 *
 * One row per tenant. Holds the API key Buildlish uses to call
 * Composio's management API (list toolkits, create connections,
 * execute actions). User-level OAuth bundles for individual SaaS
 * services live in ComposioConnection.
 *
 * Encrypted in the same way LlmCredential is — the plaintext key
 * never leaves the BridgeService's decrypt call.
 */
@Model({
  tableName: 'composio_credentials',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'Tenant-level Composio API key used to fetch toolkits and execute actions.',
    module: 'composio',
    nameField: 'label',
    summaryFields: ['label', 'isActive', 'baseUrl'],
    approvalRequired: ['create', 'update', 'delete'],
  },
})
export class ComposioCredential extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    label: { type: 'string', length: 200, default: 'default' },
    apiKeyEncrypted: { type: 'text', required: true, help: 'Encrypted Composio API key. Decrypted only at call time.' },
    baseUrl: { type: 'string', length: 500, default: 'https://backend.composio.dev', help: 'Override for self-hosted Composio.' },

    isActive: { type: 'boolean', default: true },
    lastUsedAt: { type: 'timestamptz' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [{ columns: ['isActive'] }]
}
