import { BaseModel, Model } from '@buildlish/core'

/**
 * Workspace — the top-level container a customer creates after signing up
 * to app.buildlish.com. Maps 1:1 to a "business" (an org / tenant).
 *
 * A workspace owns:
 *   - environments (prod / staging / dev), each an isolated runtime
 *   - members + invitations
 *   - one billing account + an active subscription
 *   - API keys + audit events
 *
 * `slug` is the public handle used in URLs and as the default subdomain
 * root (acme → acme.buildlish.app). It is globally unique because the
 * subdomain namespace is shared across all customers.
 */
@Model({
  tableName: 'platform_workspaces',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: true,
})
export class Workspace extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    slug: {
      type: 'string', required: true, unique: true, length: 63,
      help: 'Globally unique handle. Used as default subdomain root (acme → acme.buildlish.app) and in console URLs.',
    },
    name:        { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    ownerUserId: {
      type: 'uuid', required: true,
      reference: { table: 'users', field: 'id', onDelete: 'RESTRICT' },
      help: 'Original creator. Ownership can be transferred via a member-role change.',
    },

    plan: {
      type: 'enum',
      enumName: 'platform_workspace_plan_enum',
      enum: ['free', 'starter', 'growth', 'business', 'enterprise'],
      default: 'free',
      required: true,
    },

    status: {
      type: 'enum',
      enumName: 'platform_workspace_status_enum',
      enum: ['active', 'suspended', 'archived'],
      default: 'active',
      required: true,
    },

    region: {
      type: 'string', length: 32, default: 'us-east-1',
      help: 'Primary region where this workspace\'s environments are scheduled by default.',
    },

    logoUrl: { type: 'string', length: 500 },
    settings: { type: 'jsonb', help: 'Workspace-wide preferences (default theme, locale, notification routing).' },
    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['slug'] },
    { columns: ['ownerUserId'] },
    { columns: ['status'] },
    { columns: ['plan'] },
  ]
}
