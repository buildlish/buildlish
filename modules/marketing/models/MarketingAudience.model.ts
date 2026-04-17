import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_audiences',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false
})
export class MarketingAudience extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100, unique: true },
    description: { type: 'text' },
    type: {
      type: 'enum',
      enumName: 'marketing_audience_type_enum',
      enum: ['static', 'dynamic'],
      default: 'static',
      required: true
    },
    domain: { type: 'jsonb' },
    memberIds: { type: 'jsonb' },
    memberCount: { type: 'integer', default: 0 },
    lastComputedAt: { type: 'timestamptz' },
    sourceModel: { type: 'string', length: 100, default: 'users' },
    tags: { type: 'jsonb' },
    status: {
      type: 'enum',
      enumName: 'marketing_audience_status_enum',
      enum: ['active', 'archived'],
      default: 'active',
      required: true
    },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    metadata: { type: 'jsonb' },
  }

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    campaigns: { type: 'hasMany', model: 'MarketingCampaignAudience', foreignKey: 'audienceId' },
  }

  static actions = {
    refresh_count: {
      label: 'Refresh Count',
      method: 'refresh_count',
      confirm: 'Recompute audience member count?',
      multi: false,
    },
    archive: {
      label: 'Archive',
      method: 'archive',
      confirm: 'Archive this audience?',
      multi: true,
    },
  }

  static async refresh_count(ids: string[]): Promise<{ message: string }> {
    return { message: 'Audience count refreshed' }
  }

  static async archive(ids: string[]): Promise<{ message: string }> {
    return { message: 'Audience archived' }
  }
}
