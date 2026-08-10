import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'sessions',
  acl: false,
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: true
})
export class Session extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    userId: { type: 'uuid', required: true, reference: { table: 'users', field: 'id' } },
    token: { type: 'text', required: true, unique: true },
    refreshToken: { type: 'text' },

    device: { type: 'string', length: 200 },
    browser: { type: 'string', length: 100 },
    os: { type: 'string', length: 100 },
    ipAddress: { type: 'inet' },
    location: { type: 'jsonb' },

    lastActivityAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    expiresAt: { type: 'timestamptz', required: true },

    isActive: { type: 'boolean', default: true },
    revokedAt: { type: 'timestamptz' },
    revokedBy: { type: 'uuid' },
    revokeReason: { type: 'string', length: 255 },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static indexes = [
    { columns: ['userId'] },
    { columns: ['token'] },
    { columns: ['refreshToken'] },
    { columns: ['expiresAt'] },
    { columns: ['isActive'] }
  ]

  static relations = {
    user: { type: 'belongsTo', model: 'User', foreignKey: 'userId' }
  }
}