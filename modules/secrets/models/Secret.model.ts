import { BaseModel, Model } from '@buildlish/core'

/**
 * Secret — one encrypted credential.
 *
 * The plaintext value never lives on this row — only the AES-256-GCM
 * ciphertext (encoded as base64 by Crypto.encrypt from @buildlish/core).
 * `encryptionKeyId` records which master key wrapped it, so rotation is
 * non-destructive: existing rows stay readable until they're re-encrypted.
 *
 * Resolution order when consumers call SecretsService.get(code, ctx):
 *   1. user-scope    (userId    = ctx.userId)
 *   2. project-scope (projectId = ctx.projectId)
 *   3. company-scope (companyId = ctx.companyId)
 *   4. system-scope  (no scope refs)
 *   5. env-fallback  (process.env[fallbackEnv])
 */
@Model({
  tableName: 'secrets',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false
})
export class Secret extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },

    // Stable lookup code — e.g. 'e2b.api_key', 'stripe.secret_key', 'openai.key'
    // Convention: '<provider>.<purpose>' lowercase + dot-separated.
    code: { type: 'string', required: true, length: 200 },

    description: { type: 'text' },

    secretType: {
      type: 'enum',
      enumName: 'secret_type_enum',
      enum: [
        'api_key', 'oauth_token', 'oauth_refresh', 'password', 'webhook_url',
        'database_url', 'connection_string', 'certificate', 'ssh_key',
        'jwt_secret', 'encryption_key', 'service_account', 'generic'
      ],
      default: 'api_key'
    },

    // Optional provider tag (e.g. 'e2b', 'aws', 'openai', 'stripe', 'sendgrid')
    provider: { type: 'string', length: 80 },

    // Optional environment ('production' | 'staging' | 'development')
    environment: { type: 'string', length: 40 },

    // ── Scoping ──
    // Exactly one of these defines the read scope; SecretsService walks
    // user → project → company → system on lookup.
    scope: {
      type: 'enum',
      enumName: 'secret_scope_enum',
      enum: ['system', 'company', 'project', 'user', 'module'],
      default: 'company'
    },

    vaultId: {
      type: 'uuid',
      reference: { table: 'secret_vaults', field: 'id', onDelete: 'SET NULL' }
    },
    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' }
    },
    userId: {
      type: 'uuid',
      reference: { table: 'users', field: 'id', onDelete: 'CASCADE' }
    },
    projectId: { type: 'uuid' },
    moduleCode: { type: 'string', length: 80 },

    // ── Encryption ──
    // Crypto.encrypt() returns a base64 envelope (salt|iv|tag|ciphertext).
    encryptedValue: { type: 'text', required: true },

    encryptionKeyId: {
      type: 'uuid',
      required: true,
      reference: { table: 'encryption_keys', field: 'id', onDelete: 'RESTRICT' }
    },

    // Hint shown in UI without revealing the secret — first/last 4 chars
    valuePreview: { type: 'string', length: 80 },

    // Hash of the plaintext — lets the API compare-set without decrypting
    valueHash: { type: 'string', length: 128 },

    // ── Lifecycle ──
    expiresAt: { type: 'timestamptz' },
    rotateAfterDays: { type: 'integer' },
    lastUsedAt: { type: 'timestamptz' },
    lastRotatedAt: { type: 'timestamptz' },

    accessCount: { type: 'integer', default: 0 },

    // ── Status ──
    status: {
      type: 'enum',
      enumName: 'secret_status_enum',
      enum: ['active', 'expired', 'revoked', 'pending', 'rotating'],
      default: 'active'
    },

    // Tags for free-form grouping (e.g. ['prod', 'critical', 'pci'])
    tags: { type: 'jsonb' },

    createdBy: {
      type: 'uuid',
      reference: { table: 'users', field: 'id', onDelete: 'SET NULL' }
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    vault: { type: 'belongsTo', model: 'SecretVault', foreignKey: 'vaultId' },
    encryptionKey: { type: 'belongsTo', model: 'EncryptionKey', foreignKey: 'encryptionKeyId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    user: { type: 'belongsTo', model: 'User', foreignKey: 'userId' },
    createdByUser: { type: 'belongsTo', model: 'User', foreignKey: 'createdBy' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['provider'] },
    { columns: ['scope'] },
    { columns: ['companyId'] },
    { columns: ['userId'] },
    { columns: ['projectId'] },
    { columns: ['moduleCode'] },
    { columns: ['status'] },
    { columns: ['expiresAt'] },
    { columns: ['code', 'scope', 'companyId', 'userId', 'projectId', 'environment'], unique: true }
  ]
}
