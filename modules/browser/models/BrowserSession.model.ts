import { BaseModel, Model } from '@buildlish/core'

/**
 * BrowserSession — a long-lived headless browser bound to a Buildlish
 * user.
 *
 * One row per (user, target site). Stores the persistence handle
 * (Browserbase session id when using the cloud backend; storage-state
 * blob for the local Playwright backend) so the next workflow run on
 * the same site reuses the logged-in state instead of re-authing.
 *
 * Selector cache lives in `selectorCache` jsonb — Stagehand's pattern:
 * the first run uses the LLM to resolve `act("click sign in")` into a
 * concrete selector; subsequent runs hit cache and skip the LLM call.
 * Customer-visible benefit: repeated automations approach $0 of LLM
 * cost after the first warm-up.
 */
@Model({
  tableName: 'browser_sessions',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A reusable browser session — auth state + selector cache — bound to a user and a target site.',
    module: 'browser',
    nameField: 'label',
    summaryFields: ['label', 'targetUrl', 'userId', 'backend', 'status', 'lastUsedAt'],
  },
})
export class BrowserSession extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    userId: { type: 'uuid', required: true, reference: { table: 'users', onDelete: 'CASCADE' } },
    label: { type: 'string', length: 200, help: 'Human-friendly name shown in the UI.' },
    targetUrl: { type: 'string', length: 500, required: true, help: 'Origin this session is scoped to.' },

    backend: { type: 'enum', enum: ['playwright_local', 'browserbase', 'stagehand_local'], default: 'stagehand_local' },

    /** Encrypted persistence handle:
     *    playwright_local → JSON storageState blob
     *    browserbase      → external session id
     *    stagehand_local  → storageState blob */
    persistenceEncrypted: { type: 'text' },

    /** Cache of "natural language → concrete selector" mappings. The
     *  body is a small JSON object Stagehand's act() can repopulate
     *  cheaply; we keep it on the session row to avoid an extra table
     *  for the typical few-dozen-action workflow. */
    selectorCache: { type: 'jsonb' },

    status: { type: 'enum', enum: ['active', 'expired', 'revoked'], default: 'active' },
    lastUsedAt: { type: 'timestamptz' },
    expiresAt: { type: 'timestamptz' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['userId'] },
    { columns: ['userId', 'targetUrl'] },
    { columns: ['status'] },
  ]
}
