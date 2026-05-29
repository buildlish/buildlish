import { BaseModel, Model } from '@buildlish/core'

/**
 * SecretVault — a namespace + policy bundle for a group of secrets.
 *
 * Vaults are the unit of organization users see in the UI: "AWS Production",
 * "Stripe Test", "Yahya's Personal". Each vault scopes secrets to either the
 * system, a company, a project, an environment, or a single user, and can
 * pin its own encryption key + rotation policy.
 */
@Model({
  tableName: 'secret_vaults',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false
})
export class SecretVault extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100 },
    description: { type: 'text' },

    vaultType: {
      type: 'enum',
      enumName: 'secret_vault_type_enum',
      enum: ['system', 'company', 'project', 'user', 'environment', 'module'],
      default: 'company'
    },

    // Which encryption key wraps this vault's secrets by default
    encryptionKeyId: {
      type: 'uuid',
      reference: { table: 'encryption_keys', field: 'id', onDelete: 'SET NULL' }
    },

    // Optional environment scope ('production', 'staging', 'development', …)
    environment: { type: 'string', length: 40 },

    // For vaultType='module': the module code that owns this vault
    moduleCode: { type: 'string', length: 80 },

    // Policy
    defaultExpiryDays: { type: 'integer' },
    requireRotation: { type: 'boolean', default: false },
    rotationDays: { type: 'integer' },
    requireApprovalToRead: { type: 'boolean', default: false },

    // Scoping references
    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'CASCADE' }
    },
    userId: {
      type: 'uuid',
      reference: { table: 'users', field: 'id', onDelete: 'CASCADE' }
    },

    status: {
      type: 'enum',
      enumName: 'secret_vault_status_enum',
      enum: ['active', 'paused', 'archived'],
      default: 'active'
    },

    isSystem: { type: 'boolean', default: false },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    encryptionKey: { type: 'belongsTo', model: 'EncryptionKey', foreignKey: 'encryptionKeyId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    user: { type: 'belongsTo', model: 'User', foreignKey: 'userId' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['vaultType'] },
    { columns: ['companyId'] },
    { columns: ['userId'] },
    { columns: ['moduleCode'] },
    { columns: ['code'], unique: true }
  ]
}
