import { BaseModel, Model } from '@buildlish/core'

/**
 * ComposioToolkit — a SaaS service Composio knows how to talk to
 * (Stripe, Salesforce, Slack, etc.).
 *
 * Cached locally so the admin UI can list what's available without
 * hitting the Composio API on every page load. `BridgeService.sync()`
 * refreshes the cache from Composio's catalog.
 *
 * The actual *tools* a toolkit exposes (e.g. `stripe_create_invoice`)
 * are registered dynamically with MCPServer at boot — they live
 * in-memory, not in this table, so the registry size doesn't bloat
 * the DB.
 */
@Model({
  tableName: 'composio_toolkits',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A cached entry from the Composio toolkit catalog (Stripe, Salesforce, etc.).',
    module: 'composio',
    nameField: 'name',
    summaryFields: ['slug', 'name', 'category', 'isEnabled', 'toolCount'],
  },
})
export class ComposioToolkit extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    slug: { type: 'string', required: true, length: 100, help: 'Composio identifier — e.g. "stripe", "salesforce".' },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    category: { type: 'string', length: 100 },
    iconUrl: { type: 'string', length: 500 },

    authType: { type: 'enum', enum: ['oauth2', 'api_key', 'basic', 'bearer', 'none'], default: 'oauth2' },
    toolCount: { type: 'integer', default: 0 },

    /** When false, the toolkit is in the cache but tools aren't
     *  registered with MCP for this tenant. Lets admins curate. */
    isEnabled: { type: 'boolean', default: false },

    /** Free-form metadata from Composio's catalog response. */
    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['slug'], unique: true },
    { columns: ['category'] },
    { columns: ['isEnabled'] },
  ]
}
