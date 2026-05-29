import { BaseModel, Model } from '@buildlish/core'

/**
 * EncryptionKey — a master key (KEK) used to wrap secret payloads.
 *
 * Stored row points to *where* the actual key material lives (env var, KMS,
 * Vault, etc.) — never the raw bytes. Multiple keys may exist so the vault
 * can rotate without re-encrypting everything at once: each Secret records
 * which key was used (encryptionKeyId), and SecretsService picks the
 * currently active key for new writes.
 */
@Model({
  tableName: 'encryption_keys',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false
})
export class EncryptionKey extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    alias: { type: 'string', required: true, unique: true, length: 80 },
    description: { type: 'text' },

    keyType: {
      type: 'enum',
      enumName: 'encryption_key_type_enum',
      enum: ['master', 'data', 'derived'],
      default: 'master'
    },

    // Where the actual key material is stored
    source: {
      type: 'enum',
      enumName: 'encryption_key_source_enum',
      enum: ['env', 'aws_kms', 'gcp_kms', 'azure_kv', 'hashicorp_vault', 'database', 'literal'],
      default: 'env'
    },

    // Source-specific lookup: env var name, KMS ARN, Vault path, etc.
    sourceRef: { type: 'string', length: 500 },

    // For source='literal' (dev only) the wrapped key material as base64.
    // Production deployments MUST use source ∈ env/kms.
    wrappedKey: { type: 'text' },

    algorithm: {
      type: 'string',
      length: 40,
      default: 'aes-256-gcm'
    },

    rotatedAt: { type: 'timestamptz' },
    retiredAt: { type: 'timestamptz' },

    isActive: { type: 'boolean', default: true },
    isDefault: { type: 'boolean', default: false },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static indexes = [
    { columns: ['alias'], unique: true },
    { columns: ['isActive'] },
    { columns: ['isDefault'] },
    { columns: ['source'] }
  ]
}
