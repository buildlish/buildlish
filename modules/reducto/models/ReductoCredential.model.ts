import { BaseModel, Model, logger } from '@buildlish/core'

/**
 * ReductoCredential — the tenant's Reducto API key.
 *
 * One row per tenant (multiple allowed for prod / sandbox keys). Holds
 * the bearer token Buildlish uses to call Reducto's HTTP API for upload,
 * parse, extract, split, and pipeline. The plaintext key is stored in
 * the central SecretsService vault when available; legacy rows fall
 * back to the apiKeyEncrypted column.
 */
async function loadSecretsService(): Promise<any | null> {
  try {
    const mod = await import('@buildlish/module-secrets' as never).catch(() => null) as any
    return mod?.SecretsService ?? null
  } catch {
    return null
  }
}

const defaultSecretCode = (label: string): string =>
  `reducto.credential.${(label || 'default').toLowerCase().replace(/[^a-z0-9]+/g, '_')}.api_key`

@Model({
  tableName: 'reducto_credentials',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class ReductoCredential extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    label: { type: 'string', required: true, length: 200, default: 'default' },
    environment: {
      type: 'enum',
      enumName: 'reducto_credential_env_enum',
      enum: ['production', 'sandbox'],
      default: 'production',
    },

    apiKeyEncrypted: { type: 'text' },
    secretCode: { type: 'string', length: 200 },
    secretScope: {
      type: 'enum',
      enumName: 'reducto_credential_secret_scope_enum',
      enum: ['system', 'company', 'user', 'project', 'module'],
      default: 'system',
    },

    baseUrl: { type: 'string', length: 500, default: 'https://platform.reducto.ai' },

    isDefault: { type: 'boolean', default: false },
    isActive: { type: 'boolean', default: true, required: true },

    lastUsedAt: { type: 'timestamptz' },
    lastError: { type: 'string', length: 1000 },

    totalRequests: { type: 'integer', default: 0 },
    totalPagesParsed: { type: 'integer', default: 0 },
    totalSecondsBilled: { type: 'decimal', precision: 14, scale: 2, default: '0' },
  }

  static indexes = [
    { columns: ['isActive', 'isDefault'] },
    { columns: ['environment'] },
  ]

  protected static async beforeCreate<T>(data: Partial<T>): Promise<Partial<T>> {
    const d = data as any
    if (d.apiKeyEncrypted && !String(d.apiKeyEncrypted).includes(':')) {
      const code = d.secretCode || defaultSecretCode(d.label || 'default')
      const stored = await this.storeInVault(code, String(d.apiKeyEncrypted), d.secretScope ?? 'system')
      if (stored) {
        d.secretCode = code
        d.apiKeyEncrypted = null
      }
    }
    return data
  }

  protected static async beforeUpdate<T>(_id: string, data: Partial<T>, existing: T): Promise<Partial<T>> {
    const d = data as any
    if (d.apiKeyEncrypted && !String(d.apiKeyEncrypted).includes(':')) {
      const e = existing as any
      const code = d.secretCode || e?.secretCode || defaultSecretCode(d.label || e?.label || 'default')
      const stored = await this.storeInVault(code, String(d.apiKeyEncrypted), d.secretScope ?? e?.secretScope ?? 'system')
      if (stored) {
        d.secretCode = code
        d.apiKeyEncrypted = null
      }
    }
    return data
  }

  private static async storeInVault(secretCode: string, plaintext: string, scope: string): Promise<boolean> {
    const SecretsService = await loadSecretsService()
    if (!SecretsService) return false
    try {
      await SecretsService.set(secretCode, plaintext, {
        scope,
        name: `Reducto credential: ${secretCode}`,
        description: 'Reducto API bearer token used for parse/extract/split calls.',
        provider: 'reducto',
        secretType: 'api_key',
        upsert: true,
        asSystem: true,
        moduleCode: 'reducto',
      })
      return true
    } catch (err) {
      logger.warn(`ReductoCredential: vault write failed for ${secretCode}`, err)
      return false
    }
  }

  static async getDecryptedKey(
    id: string,
    ctx?: { companyId?: string; userId?: string; projectId?: string },
  ): Promise<string | null> {
    const row = await this.findById(id) as any
    if (!row) return null
    if (row.secretCode) {
      const SecretsService = await loadSecretsService()
      if (SecretsService) {
        try {
          const value = await SecretsService.get(row.secretCode, {
            ...(ctx ?? {}),
            moduleCode: 'reducto',
            asSystem: !ctx,
            fallbackEnv: 'REDUCTO_API_KEY',
          })
          if (value) return value
        } catch (err) {
          logger.warn(`ReductoCredential: vault read failed for ${row.secretCode}`, err)
        }
      }
    }
    if (row.apiKeyEncrypted) return row.apiKeyEncrypted
    return process.env.REDUCTO_API_KEY ?? null
  }

  static async getDefault(): Promise<any | null> {
    const rows: any[] = await this.findAll({ where: { isActive: true, isDefault: true }, limit: 1 } as any).catch(() => [])
    if (rows[0]) return rows[0]
    const fallback: any[] = await this.findAll({ where: { isActive: true }, limit: 1 } as any).catch(() => [])
    return fallback[0] || null
  }

  static async trackUsage(id: string, pages: number, seconds: number): Promise<void> {
    const row = await this.findById(id) as any
    if (!row) return
    await this.update(id, {
      lastUsedAt: new Date().toISOString(),
      totalRequests: (row.totalRequests || 0) + 1,
      totalPagesParsed: (row.totalPagesParsed || 0) + (pages || 0),
      totalSecondsBilled: Number(row.totalSecondsBilled || 0) + (seconds || 0),
    })
  }

  static async actionTestConnection(ids: string[]) {
    const id = ids[0]
    if (!id) return { effect: 'notification' as const, type: 'warning', title: 'No row', message: 'Select a credential.' }
    const apiKey = await this.getDecryptedKey(id)
    if (!apiKey) {
      return { effect: 'notification' as const, type: 'warning', title: 'No API key', message: 'Set an API key, then test again.' }
    }
    const row = await this.findById(id) as any
    const baseUrl = (row?.baseUrl || 'https://platform.reducto.ai').replace(/\/$/, '')
    try {
      const res = await fetch(`${baseUrl}/health`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${apiKey}` },
      })
      if (!res.ok) {
        const text = await res.text().catch(() => '')
        await this.update(id, { lastError: `HTTP ${res.status}: ${text.slice(0, 500)}` })
        return { effect: 'notification' as const, type: 'danger', title: 'Reducto rejected the key', message: `HTTP ${res.status}` }
      }
      await this.update(id, { lastError: null, lastUsedAt: new Date().toISOString() })
      return { effect: 'notification' as const, type: 'success', title: 'Connected', message: `Reducto at ${baseUrl} accepted the key.` }
    } catch (err: any) {
      await this.update(id, { lastError: String(err?.message || err).slice(0, 500) })
      return { effect: 'notification' as const, type: 'danger', title: 'Connection failed', message: String(err?.message || err) }
    }
  }
}
