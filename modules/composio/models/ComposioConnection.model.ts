import { BaseModel, Model } from '@buildlish/core'

/**
 * ComposioConnection — a user's OAuth-linked account on a SaaS service.
 *
 * One row per (user, toolkit). When an agent (running as that user)
 * invokes a Composio-bridged tool, BridgeService looks up the
 * matching connection and passes the connection id to Composio so
 * the call is authorised as the right person.
 *
 * Status lifecycle:
 *   - pending  : OAuth flow initiated; waiting for user to complete
 *   - active   : Connected and usable
 *   - expired  : Composio reports refresh failure — UI prompts re-auth
 *   - revoked  : User unlinked the account
 *
 * The `composioConnectionId` is the opaque id Composio returns; it's
 * what their execute-action endpoint expects, not the Buildlish row id.
 */
@Model({
  tableName: 'composio_connections',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A user\'s OAuth connection to a SaaS service via Composio.',
    module: 'composio',
    nameField: 'displayName',
    summaryFields: ['toolkitSlug', 'userId', 'status', 'displayName'],
  },
})
export class ComposioConnection extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    toolkitSlug: { type: 'string', required: true, length: 100, help: 'References ComposioToolkit.slug.' },
    userId: { type: 'uuid', required: true, reference: { table: 'users', onDelete: 'CASCADE' } },

    /** Composio's opaque connection id — passed to their execute-action API. */
    composioConnectionId: { type: 'string', length: 200 },

    displayName: { type: 'string', length: 200, help: 'e.g. the connected Stripe account name.' },
    status: { type: 'enum', enum: ['pending', 'active', 'expired', 'revoked'], default: 'pending' },

    lastUsedAt: { type: 'timestamptz' },
    lastError: { type: 'text' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['toolkitSlug', 'userId'], unique: true },
    { columns: ['userId'] },
    { columns: ['status'] },
  ]
}
