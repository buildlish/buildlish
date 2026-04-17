import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'oauth_tokens',
  timestamps: true,
  acl: false,
  audit: false,
  multiTenant: false,
  softDelete: false,
})
export class OAuthToken extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    accessToken: { type: 'text', required: true, unique: true },
    refreshToken: { type: 'text', unique: true },
    tokenType: { type: 'string', default: 'Bearer', length: 50 },

    clientId: { type: 'uuid', required: true, reference: { table: 'oauth_clients', field: 'id' } },
    userId: { type: 'uuid', reference: { table: 'users', field: 'id' } },

    scopes: { type: 'jsonb', default: [] },

    accessTokenExpiresAt: { type: 'timestamptz', required: true },
    refreshTokenExpiresAt: { type: 'timestamptz' },

    isRevoked: { type: 'boolean', default: false },
    revokedAt: { type: 'timestamptz' },

    ipAddress: { type: 'inet' },
    userAgent: { type: 'string', length: 500 },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['accessToken'] },
    { columns: ['refreshToken'] },
    { columns: ['clientId'] },
    { columns: ['userId'] },
    { columns: ['accessTokenExpiresAt'] },
  ]

  static relations = {
    client: { type: 'belongsTo', model: 'OAuthClient', foreignKey: 'clientId' },
    user: { type: 'belongsTo', model: 'User', foreignKey: 'userId' },
  }
}
