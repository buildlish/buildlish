import { BaseModel, Model, logger } from '@buildlish/core'
import crypto from 'crypto'

/**
 * Legacy AES-CBC encryption — kept only so existing `builder_providers.apiKey`
 * ciphertext stays readable. New writes go through SecretsService.
 *
 * The legacy ciphertext shape is `<iv hex>:<encrypted hex>`; anything without
 * a colon is treated as plaintext (transient form during write).
 */
const ENCRYPTION_KEY = process.env.BUILDER_ENCRYPTION_KEY || 'buildlish-builder-default-key-32ch'
const IV_LENGTH = 16

/**
 * Best-effort dynamic import of the secrets vault. Returns null when the
 * module is not loaded (legacy environments or unit tests).
 */
async function loadSecretsService(): Promise<any | null> {
  try {
    const mod = await import('@buildlish/module-secrets' as never).catch(() => null) as any
    return mod?.SecretsService ?? null
  } catch {
    return null
  }
}

/**
 * Conventional secret code for a provider row. Stable across renames as long
 * as `code` is stable (which is the unique column on the model).
 */
function defaultSecretCode(providerCode: string): string {
  return `builder.provider.${providerCode}.api_key`
}

@Model({
  tableName: 'builder_providers',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false,
  acl: false
})
export class BuilderProvider extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 100 },
    code: { type: 'string', required: true, unique: true, length: 50 },

    provider: {
      type: 'enum',
      enumName: 'builder_provider_type_enum',
      enum: ['claude', 'openai', 'custom'],
      required: true
    },

    model: { type: 'string', length: 100, required: true },

    // Legacy column — pre-secrets-vault rows still hold their AES-CBC
    // ciphertext here. New rows migrate the value to the central SecretsService
    // and leave this empty; the vault lookup happens via `secretCode`.
    apiKey: { type: 'text' },

    // ── Centralised vault pointer (preferred path) ──
    //   secretCode  : SecretsService lookup key (e.g. 'builder.provider.openai.api_key')
    //   secretScope : which scope SecretsService.get() should use ('system'|'company'|'user'|'project')
    secretCode: { type: 'string', length: 200 },
    secretScope: {
      type: 'enum',
      enumName: 'builder_provider_secret_scope_enum',
      enum: ['system', 'company', 'user', 'project', 'module'],
      default: 'system'
    },

    baseUrl: { type: 'url' },
    maxTokens: { type: 'integer', default: 4096 },
    temperature: { type: 'decimal', precision: 3, scale: 2, default: 0.7 },

    headers: { type: 'jsonb' },
    options: { type: 'jsonb' },

    isDefault: { type: 'boolean', default: false },
    isActive: { type: 'boolean', default: true },
    sequence: { type: 'integer', default: 10 },

    totalTokensUsed: { type: 'integer', default: 0 },
    totalRequests: { type: 'integer', default: 0 },
    lastUsedAt: { type: 'timestamptz' },

    metadata: { type: 'jsonb' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['provider'] },
    { columns: ['isDefault'] },
  ]

  // ─── Encryption helpers ─────────────────────────────────────

  private static encryptValue(text: string): string {
    const key = crypto.scryptSync(ENCRYPTION_KEY, 'salt', 32)
    const iv = crypto.randomBytes(IV_LENGTH)
    const cipher = crypto.createCipheriv('aes-256-cbc', key, iv)
    let encrypted = cipher.update(text, 'utf8', 'hex')
    encrypted += cipher.final('hex')
    return iv.toString('hex') + ':' + encrypted
  }

  private static decryptValue(encrypted: string): string {
    const key = crypto.scryptSync(ENCRYPTION_KEY, 'salt', 32)
    const parts = encrypted.split(':')
    const iv = Buffer.from(parts.shift()!, 'hex')
    const encryptedText = parts.join(':')
    const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv)
    let decrypted = decipher.update(encryptedText, 'hex', 'utf8')
    decrypted += decipher.final('utf8')
    return decrypted
  }

  // ─── Lifecycle hooks ────────────────────────────────────────

  /**
   * On create: if a plaintext `apiKey` arrives, store it in the SecretsService
   * vault instead of on the row. `secretCode` is filled in from the row's code
   * (e.g. 'builder.provider.openai.api_key') and the `apiKey` column is cleared.
   *
   * When SecretsService is unavailable, falls back to the legacy AES-CBC
   * encryption so existing flows keep working.
   */
  protected static async beforeCreate<T>(data: Partial<T>): Promise<Partial<T>> {
    const d = data as any
    if (d.apiKey && !String(d.apiKey).includes(':')) {
      const code = d.secretCode || (d.code ? defaultSecretCode(d.code) : null)
      const stored = code ? await this.storeInVault(code, String(d.apiKey), d.secretScope ?? 'system') : false
      if (stored) {
        d.secretCode = code
        d.apiKey = null
      } else {
        d.apiKey = this.encryptValue(d.apiKey)
      }
    }
    return data
  }

  protected static async beforeUpdate<T>(_id: string, data: Partial<T>, existing: T): Promise<Partial<T>> {
    const d = data as any
    if (d.apiKey && !String(d.apiKey).includes(':')) {
      const code = d.secretCode || (existing as any)?.secretCode || (d.code ?? (existing as any)?.code ? defaultSecretCode(d.code ?? (existing as any).code) : null)
      const stored = code ? await this.storeInVault(code, String(d.apiKey), d.secretScope ?? (existing as any)?.secretScope ?? 'system') : false
      if (stored) {
        d.secretCode = code
        d.apiKey = null
      } else {
        d.apiKey = this.encryptValue(d.apiKey)
      }
    }
    return data
  }

  /**
   * Write a plaintext key into the central vault. Returns true when the vault
   * is available and accepted the value, false otherwise.
   */
  private static async storeInVault(secretCode: string, plaintext: string, scope: string): Promise<boolean> {
    const SecretsService = await loadSecretsService()
    if (!SecretsService) return false
    try {
      await SecretsService.set(secretCode, plaintext, {
        scope,
        name: `Builder Provider: ${secretCode}`,
        description: 'Auto-migrated from builder_providers.apiKey',
        provider: 'builder',
        secretType: 'api_key',
        upsert: true,
        asSystem: true,
        moduleCode: 'builder',
      })
      return true
    } catch (err) {
      logger.warn(`BuilderProvider: vault write failed for ${secretCode}`, err)
      return false
    }
  }

  // ─── Business methods ───────────────────────────────────────

  /**
   * Resolve the provider's API key. Resolution order:
   *   1. Central SecretsService via `secretCode` (current path)
   *   2. Legacy AES-CBC ciphertext in `apiKey` (pre-vault rows)
   *   3. Raw `apiKey` value (literal — discouraged but preserved for tests)
   *
   * Pass a context (companyId / userId / projectId) to scope the vault lookup.
   * Most callers want `getDecryptedKey(id)` without context — that resolves
   * with `asSystem: true` for backward compatibility.
   */
  static async getDecryptedKey(
    id: string,
    ctx?: { companyId?: string; userId?: string; projectId?: string; isAdmin?: boolean }
  ): Promise<string | null> {
    const record = await this.findById(id) as any
    if (!record) return null

    if (record.secretCode) {
      const SecretsService = await loadSecretsService()
      if (SecretsService) {
        try {
          const value = await SecretsService.get(record.secretCode, {
            ...(ctx ?? {}),
            moduleCode: 'builder',
            asSystem: !ctx,
            fallbackEnv: undefined,
          })
          if (value) return value
        } catch (err) {
          logger.warn(`BuilderProvider: vault read failed for ${record.secretCode}`, err)
        }
      }
    }

    if (!record.apiKey) return null
    try {
      return this.decryptValue(record.apiKey)
    } catch {
      return record.apiKey
    }
  }

  /**
   * Migrate a row's legacy ciphertext into the SecretsService vault. Idempotent.
   * Returns the secret code on success or null when nothing to migrate.
   */
  static async migrateToVault(id: string): Promise<string | null> {
    const record = await this.findById(id) as any
    if (!record) return null
    if (record.secretCode && !record.apiKey) return record.secretCode

    // Resolve plaintext from whichever path currently holds it
    let plaintext: string | null = null
    if (record.apiKey) {
      try { plaintext = this.decryptValue(record.apiKey) } catch { plaintext = record.apiKey }
    }
    if (!plaintext) return null

    const code = record.secretCode || defaultSecretCode(record.code)
    const stored = await this.storeInVault(code, plaintext, record.secretScope ?? 'system')
    if (!stored) return null

    await this.update(id, { secretCode: code, apiKey: null })
    return code
  }

  static async getDefaultProvider(): Promise<any> {
    return await this.findOne({ isDefault: true, isActive: true })
  }

  static async trackUsage(id: string, tokensUsed: number): Promise<void> {
    const record = await this.findById(id) as any
    if (!record) return
    await this.update(id, {
      totalTokensUsed: (record.totalTokensUsed || 0) + tokensUsed,
      totalRequests: (record.totalRequests || 0) + 1,
      lastUsedAt: new Date().toISOString(),
    })
  }

  // ─── Server Actions ───────────────────────────────────────

  /**
   * Bulk-migrate every row's legacy ciphertext into the central vault.
   * Idempotent — already-migrated rows are skipped. Returns counts.
   */
  static async actionMigrateAllToVault(ids: string[]) {
    const targets = ids?.length ? ids : ((await this.findAll({ limit: 1000 })) as any[]).map((r) => r.id)
    let migrated = 0, skipped = 0, failed = 0
    for (const id of targets) {
      try {
        const code = await this.migrateToVault(id)
        if (code) migrated++
        else skipped++
      } catch {
        failed++
      }
    }
    return {
      effect: 'notification' as const,
      type: migrated > 0 ? 'success' : 'info',
      title: 'Vault migration',
      message: `Migrated ${migrated}, skipped ${skipped}, failed ${failed} provider${targets.length === 1 ? '' : 's'}.`,
    }
  }

  static async actionTestConnection(ids: string[]) {
    const id = ids[0]
    const record = await this.findById(id) as any
    if (!record) {
      return { effect: 'notification' as const, type: 'danger', title: 'Error', message: 'Provider not found' }
    }

    if (!record.apiKey) {
      return { effect: 'notification' as const, type: 'warning', title: 'No API Key', message: 'Please set an API key first, then test the connection.' }
    }

    try {
      const { AIProviderService } = await import('../services/AIProviderService.js')
      // Clear cache so it picks up any key changes
      AIProviderService.clearCache()
      const provider = await AIProviderService.getProvider(id)
      const valid = await provider.validateConnection()

      if (valid) {
        return {
          effect: 'notification' as const,
          type: 'success',
          title: 'Connection Successful',
          message: `${record.name} (${record.model}) is working correctly.`,
        }
      } else {
        return {
          effect: 'notification' as const,
          type: 'warning',
          title: 'Connection Issue',
          message: `${record.name} returned an empty response. The API key may be valid but the model "${record.model}" may not be accessible.`,
        }
      }
    } catch (error: any) {
      const msg = error.message || 'Unknown error'
      // Surface the actual API error to the user
      return {
        effect: 'notification' as const,
        type: 'danger',
        title: 'Connection Failed',
        message: msg,
      }
    }
  }
}
