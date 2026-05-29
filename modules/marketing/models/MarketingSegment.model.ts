import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'marketing_segments',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false
})
export class MarketingSegment extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100, unique: true },
    description: { type: 'text' },
    listId: { type: 'uuid', ref: 'marketing_lists', onDelete: 'CASCADE' },
    type: {
      type: 'enum',
      enumName: 'marketing_segment_type_enum',
      enum: ['static', 'dynamic'],
      default: 'dynamic',
      required: true
    },
    matchMode: {
      type: 'enum',
      enumName: 'marketing_segment_match_enum',
      enum: ['all', 'any'],
      default: 'all',
      required: true
    },
    conditions: { type: 'jsonb' },
    memberCount: { type: 'integer', default: 0 },
    lastComputedAt: { type: 'timestamptz' },
    autoRefresh: { type: 'boolean', default: true },
    refreshIntervalMinutes: { type: 'integer', default: 60 },
    isFavorite: { type: 'boolean', default: false },
    status: {
      type: 'enum',
      enumName: 'marketing_segment_status_enum',
      enum: ['active', 'archived'],
      default: 'active',
      required: true
    },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['listId'] },
    { columns: ['status'] },
  ]

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    list: { type: 'belongsTo', model: 'MarketingList', foreignKey: 'listId' },
  }

  static actions = {
    refresh: {
      label: 'Refresh Segment',
      method: 'refresh',
      multi: true,
    },
    duplicate: {
      label: 'Duplicate',
      method: 'duplicate',
      multi: false,
    },
    preview_members: {
      label: 'Preview Members',
      method: 'preview_members',
      multi: false,
    },
  }

  static async refresh(ids: string[]): Promise<{ message: string }> {
    return { message: 'Segment refresh queued' }
  }

  static async duplicate(ids: string[]): Promise<{ message: string }> {
    return { message: 'Segment duplicated' }
  }

  static async preview_members(ids: string[]): Promise<{ message: string }> {
    return { message: 'Preview generated' }
  }
}
