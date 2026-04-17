import { BaseModel, Model } from '@buildlish/core'
import crypto from 'crypto'

const ENCRYPTION_KEY = process.env.BUILDER_ENCRYPTION_KEY || 'buildlish-builder-default-key-32ch'
const IV_LENGTH = 16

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
    apiKey: { type: 'text' },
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

  protected static async beforeCreate<T>(data: Partial<T>): Promise<Partial<T>> {
    if ((data as any).apiKey && !(data as any).apiKey.includes(':')) {
      (data as any).apiKey = this.encryptValue((data as any).apiKey)
    }
    return data
  }

  protected static async beforeUpdate<T>(_id: string, data: Partial<T>, _existing: T): Promise<Partial<T>> {
    if ((data as any).apiKey && !(data as any).apiKey.includes(':')) {
      (data as any).apiKey = this.encryptValue((data as any).apiKey)
    }
    return data
  }

  // ─── Business methods ───────────────────────────────────────

  static async getDecryptedKey(id: string): Promise<string | null> {
    const record = await this.findById(id) as any
    if (!record?.apiKey) return null
    try {
      return this.decryptValue(record.apiKey)
    } catch {
      return record.apiKey
    }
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
