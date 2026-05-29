import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_blacklist',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: false
})
export class MarketingBlacklist extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    type: {
      type: 'enum',
      enumName: 'marketing_blacklist_type_enum',
      enum: ['email', 'domain', 'phone', 'ip'],
      default: 'email',
      required: true
    },
    value: { type: 'string', required: true, length: 255 },
    reason: {
      type: 'enum',
      enumName: 'marketing_blacklist_reason_enum',
      enum: ['unsubscribe', 'bounce_hard', 'bounce_repeated', 'complaint', 'manual', 'gdpr_request', 'fraud'],
      default: 'manual',
      required: true
    },
    note: { type: 'text' },
    sourceCampaignId: { type: 'uuid', ref: 'marketing_campaigns', onDelete: 'SET NULL' },
    blockedBy: { type: 'uuid', ref: 'users', onDelete: 'SET NULL' },
    expiresAt: { type: 'timestamptz' },
    active: { type: 'boolean', default: true },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['type', 'value'] },
    { columns: ['companyId', 'value'] },
    { columns: ['active'] },
  ]

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    sourceCampaign: { type: 'belongsTo', model: 'MarketingCampaign', foreignKey: 'sourceCampaignId' },
    blockedByUser: { type: 'belongsTo', model: 'User', foreignKey: 'blockedBy' },
  }

  static actions = {
    deactivate: {
      label: 'Deactivate',
      method: 'deactivate',
      confirm: 'Remove these entries from the active blacklist?',
      multi: true,
    },
    reactivate: {
      label: 'Reactivate',
      method: 'reactivate',
      multi: true,
    },
  }

  static async deactivate(ids: string[]): Promise<{ message: string }> {
    return { message: 'Blacklist entries deactivated' }
  }

  static async reactivate(ids: string[]): Promise<{ message: string }> {
    return { message: 'Blacklist entries reactivated' }
  }
}
