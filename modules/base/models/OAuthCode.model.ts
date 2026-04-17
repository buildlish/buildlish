import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'oauth_codes',
  timestamps: true,
  acl: false,
  audit: false,
  multiTenant: false,
  softDelete: false,
})
export class OAuthCode extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, unique: true, length: 255 },

    clientId: { type: 'uuid', required: true, reference: { table: 'oauth_clients', field: 'id' } },
    userId: { type: 'uuid', required: true, reference: { table: 'users', field: 'id' } },

    redirectUri: { type: 'text', required: true },
    scopes: { type: 'jsonb', default: [] },

    codeChallenge: { type: 'string', length: 255 },
    codeChallengeMethod: { type: 'string', length: 10 },

    expiresAt: { type: 'timestamptz', required: true },
    isUsed: { type: 'boolean', default: false },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['clientId'] },
    { columns: ['expiresAt'] },
  ]

  static relations = {
    client: { type: 'belongsTo', model: 'OAuthClient', foreignKey: 'clientId' },
    user: { type: 'belongsTo', model: 'User', foreignKey: 'userId' },
  }
}
