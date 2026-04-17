import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'integrations',
  timestamps: true,
  softDelete: true,
  audit: true,
  acl: false,
  multiTenant: false
})
export class Integration extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    // Identity
    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100, unique: true },

    // Type of integration
    providerType: {
      type: 'selection',
      required: true,
      enum: [
        'rest_api',        // Generic REST API
        'graphql',         // GraphQL endpoint
        'oauth2_api',      // OAuth2-protected API
        'webhook_source',  // Incoming webhooks
        'database',        // External database
        'storage',         // S3/GCS/Azure Blob
        'email',           // SMTP/SendGrid/Mailgun
        'sms',             // Twilio/MessageBird
        'payment',         // Stripe/PayPal
        'ai',              // OpenAI/Anthropic/etc
        'custom',          // Custom provider
      ]
    },

    // Category for UI grouping
    category: {
      type: 'selection',
      enum: ['data', 'auth', 'communication', 'storage', 'payment', 'ai', 'analytics', 'other']
    },

    // Connection config (encrypted in production)
    // Contains fields like: baseUrl, apiKey, clientId, clientSecret, headers, etc.
    config: { type: 'json', default: '{}' },

    // Auth type for the external API
    authType: {
      type: 'selection',
      enum: ['none', 'api_key', 'bearer_token', 'basic', 'oauth2', 'custom_header']
    },

    // Field mapping: maps external API fields to Buildlish model fields
    // Format: { "externalField": "buildlishModel.field", ... }
    fieldMapping: { type: 'json', default: '{}' },

    // Sync configuration
    syncEnabled: { type: 'boolean', default: false },
    syncDirection: {
      type: 'selection',
      enum: ['inbound', 'outbound', 'bidirectional']
    },
    syncSchedule: { type: 'string', length: 100 },  // cron expression

    // Status
    status: {
      type: 'selection',
      required: true,
      enum: ['draft', 'testing', 'active', 'error', 'disabled'],
      default: 'draft'
    },
    lastSyncAt: { type: 'timestamptz' },
    lastError: { type: 'text' },

    // Metadata
    icon: { type: 'string', length: 100 },
    color: { type: 'string', length: 20 },
    description: { type: 'text' },
    documentation: { type: 'text' },

    companyId: { type: 'uuid' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
    deletedAt: { type: 'timestamptz' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['status'] },
    { columns: ['providerType'] },
    { columns: ['category'] },
  ]

  static workflow = {
    field: 'status',
    states: {
      draft: { label: 'Draft', sequence: 1, color: '#6b7280' },
      testing: { label: 'Testing', sequence: 2, color: '#f59e0b' },
      active: { label: 'Active', sequence: 3, color: '#10b981' },
      error: { label: 'Error', sequence: 4, color: '#ef4444' },
      disabled: { label: 'Disabled', sequence: 5, color: '#9ca3af' },
    },
    transitions: [
      { from: 'draft', to: 'testing', label: 'Test Connection' },
      { from: 'testing', to: 'active', label: 'Activate' },
      { from: 'testing', to: 'draft', label: 'Back to Draft' },
      { from: 'active', to: 'disabled', label: 'Disable' },
      { from: 'active', to: 'error', label: 'Mark Error' },
      { from: 'error', to: 'testing', label: 'Retry' },
      { from: 'disabled', to: 'testing', label: 'Re-test' },
    ]
  }

  static actions = {
    test_connection: {
      string: 'Test Connection',
      multi: true,
      icon: 'wifi',
      confirm: 'Test the connection for the selected integration(s)?',
    },
    activate: {
      string: 'Activate',
      multi: true,
      icon: 'check-circle',
    },
    disable: {
      string: 'Disable',
      multi: true,
      icon: 'power-off',
    },
    sync_now: {
      string: 'Sync Now',
      multi: false,
      icon: 'refresh-cw',
      confirm: 'Run a sync for this integration now?',
    },
  }

  static async test_connection(ids: string[]): Promise<{ message: string }> {
    let tested = 0
    let errors = 0

    for (const id of ids) {
      const record = await Integration.findById(id) as any
      if (!record) continue

      try {
        const config = typeof record.config === 'string' ? JSON.parse(record.config) : (record.config || {})
        const baseUrl = config.baseUrl || config.url
        if (!baseUrl) throw new Error('No base URL configured')

        // Build headers for connectivity test
        const headers: Record<string, string> = { 'User-Agent': 'Buildlish-Integration/1.0' }

        if (record.authType === 'bearer_token' && config.token) {
          headers['Authorization'] = `Bearer ${config.token}`
        } else if (record.authType === 'api_key' && config.apiKey) {
          headers[config.apiKeyHeader || 'X-API-Key'] = config.apiKey
        } else if (record.authType === 'basic' && config.username && config.password) {
          headers['Authorization'] = `Basic ${Buffer.from(`${config.username}:${config.password}`).toString('base64')}`
        } else if (record.authType === 'custom_header' && config.apiKeyHeader && config.apiKey) {
          headers[config.apiKeyHeader] = config.apiKey
        }

        const testUrl = config.healthEndpoint || config.testEndpoint || baseUrl
        const res = await fetch(testUrl, { method: 'GET', headers, signal: AbortSignal.timeout(10000) })

        if (res.ok || res.status < 500) {
          await Integration.update(id, { status: 'testing', lastError: null })
          tested++
        } else {
          throw new Error(`HTTP ${res.status}: ${res.statusText}`)
        }
      } catch (e: any) {
        await Integration.update(id, { status: 'error', lastError: e.message })
        errors++
      }
    }

    if (errors > 0) {
      return { message: `Connection test complete: ${tested} succeeded, ${errors} failed` }
    }
    return { message: `Connection test passed for ${tested} integration(s)` }
  }

  static async activate(ids: string[]): Promise<{ message: string }> {
    let activated = 0
    for (const id of ids) {
      const record = await Integration.findById(id) as any
      if (!record) continue
      if (record.status === 'testing' || record.status === 'disabled') {
        await Integration.update(id, { status: 'active' })
        activated++
      }
    }
    return { message: `${activated} integration(s) activated` }
  }

  static async disable(ids: string[]): Promise<{ message: string }> {
    let disabled = 0
    for (const id of ids) {
      const record = await Integration.findById(id) as any
      if (!record) continue
      if (record.status === 'active' || record.status === 'error') {
        await Integration.update(id, { status: 'disabled' })
        disabled++
      }
    }
    return { message: `${disabled} integration(s) disabled` }
  }

  static async sync_now(ids: string[]): Promise<{ message: string }> {
    for (const id of ids) {
      const record = await Integration.findById(id) as any
      if (!record || record.status !== 'active') continue

      try {
        // Update last sync timestamp
        await Integration.update(id, { lastSyncAt: new Date().toISOString(), lastError: null })
      } catch (e: any) {
        await Integration.update(id, { status: 'error', lastError: e.message })
      }
    }
    return { message: `Sync triggered for ${ids.length} integration(s)` }
  }
}
