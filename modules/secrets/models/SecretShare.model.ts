import { BaseModel, Model } from '@buildlish/core'

/**
 * SecretShare — an explicit grant letting an actor (user/group/role/module)
 * read or manage a secret that would otherwise be out of scope.
 *
 * Examples:
 *   - Owner shares "stripe.test" with the Engineering group → granteeType=group
 *   - System grants the website module read access to "e2b.api_key" → granteeType=module
 *   - One user shares a personal API key with a teammate → granteeType=user
 */
@Model({
  tableName: 'secret_shares',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: false
})
export class SecretShare extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    secretId: {
      type: 'uuid',
      required: true,
      reference: { table: 'secrets', field: 'id', onDelete: 'CASCADE' }
    },

    granteeType: {
      type: 'enum',
      enumName: 'secret_share_grantee_enum',
      enum: ['user', 'group', 'role', 'company', 'module', 'project'],
      default: 'user'
    },

    // Generic id — interpretation depends on granteeType
    granteeId: { type: 'string', required: true, length: 200 },

    permission: {
      type: 'enum',
      enumName: 'secret_share_permission_enum',
      enum: ['read', 'use', 'manage', 'rotate'],
      default: 'use'
    },

    // Restrict to a specific environment if set
    environment: { type: 'string', length: 40 },

    grantedBy: {
      type: 'uuid',
      reference: { table: 'users', field: 'id', onDelete: 'SET NULL' }
    },
    grantedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    expiresAt: { type: 'timestamptz' },

    status: {
      type: 'enum',
      enumName: 'secret_share_status_enum',
      enum: ['active', 'revoked', 'expired'],
      default: 'active'
    },

    revokedBy: {
      type: 'uuid',
      reference: { table: 'users', field: 'id', onDelete: 'SET NULL' }
    },
    revokedAt: { type: 'timestamptz' },
    reason: { type: 'text' },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    secret: { type: 'belongsTo', model: 'Secret', foreignKey: 'secretId' },
    grantedByUser: { type: 'belongsTo', model: 'User', foreignKey: 'grantedBy' },
    revokedByUser: { type: 'belongsTo', model: 'User', foreignKey: 'revokedBy' }
  }

  static indexes = [
    { columns: ['secretId'] },
    { columns: ['granteeType', 'granteeId'] },
    { columns: ['status'] },
    { columns: ['expiresAt'] }
  ]
}
