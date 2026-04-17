import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'social_accounts',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false
})
export class SocialAccount extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true, length: 200 },
    platform: {
      type: 'enum',
      enumName: 'social_account_platform_enum',
      enum: ['twitter', 'linkedin', 'facebook', 'instagram', 'tiktok', 'youtube', 'pinterest'],
      required: true
    },
    accountType: {
      type: 'enum',
      enumName: 'social_account_type_enum',
      enum: ['profile', 'page', 'group', 'business'],
      default: 'page'
    },
    accessToken: { type: 'text' },
    refreshToken: { type: 'text' },
    tokenExpiresAt: { type: 'timestamptz' },
    platformUserId: { type: 'string', length: 200 },
    platformPageId: { type: 'string', length: 200 },
    platformHandle: { type: 'string', length: 200 },
    profileUrl: { type: 'url', length: 500 },
    profileImage: { type: 'text' },
    status: {
      type: 'enum',
      enumName: 'social_account_status_enum',
      enum: ['active', 'expired', 'revoked', 'error'],
      default: 'active'
    },
    lastSyncAt: { type: 'timestamptz' },
    lastError: { type: 'text' },
    followerCount: { type: 'integer', default: 0 },
    followingCount: { type: 'integer', default: 0 },
    postCount: { type: 'integer', default: 0 },
    scopes: { type: 'jsonb' },
    ownerId: { type: 'uuid', ref: 'users', onDelete: 'SET NULL' },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['platform'] },
    { columns: ['status'] },
    { columns: ['platformUserId'] },
    { columns: ['ownerId'] },
    { columns: ['companyId'] },
  ]

  static relations = {
    owner: { type: 'belongsTo', model: 'User', foreignKey: 'ownerId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    posts: { type: 'hasMany', model: 'SocialPost', foreignKey: 'accountId' },
  }

  static actions = {
    reconnect: {
      label: 'Reconnect',
      method: 'reconnect',
      multi: false,
    },
    sync_profile: {
      label: 'Sync Profile',
      method: 'sync_profile',
      multi: false,
    },
    revoke: {
      label: 'Revoke',
      method: 'revoke',
      confirm: 'Revoke access for this account? This cannot be undone.',
      multi: false,
    },
  }

  static async reconnect(ids: string[]): Promise<{ message: string }> {
    return { message: 'Account reconnection initiated' }
  }

  static async sync_profile(ids: string[]): Promise<{ message: string }> {
    return { message: 'Profile sync started' }
  }

  static async revoke(ids: string[]): Promise<{ message: string }> {
    return { message: 'Account access revoked' }
  }
}
