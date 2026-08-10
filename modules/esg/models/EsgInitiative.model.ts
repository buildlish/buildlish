import { BaseModel, Model } from '@buildlish/core'

/**
 * EsgInitiative — a concrete project or action taken to improve ESG
 * performance (rooftop solar, DEI program, supplier audit drive).
 * Optionally tied to a target it contributes toward, with budget and
 * expected vs. actual impact for accountability.
 */
@Model({
  tableName: 'esg_initiatives',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false,
})
export class EsgInitiative extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true },
    pillar: {
      type: 'enum',
      enumName: 'esg_initiative_pillar_enum',
      enum: ['environmental', 'social', 'governance'],
      required: true,
    },
    description: { type: 'text' },
    status: {
      type: 'enum',
      enumName: 'esg_initiative_status_enum',
      enum: ['planned', 'in_progress', 'completed', 'on_hold', 'cancelled'],
      default: 'planned',
    },
    priority: {
      type: 'enum',
      enumName: 'esg_initiative_priority_enum',
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    startDate: { type: 'date' },
    endDate: { type: 'date' },
    budget: { type: 'decimal', precision: 18, scale: 2 },
    currency: { type: 'string', default: 'USD' },
    progress: { type: 'integer', default: 0 },
    expectedImpact: { type: 'text' },
    actualImpact: { type: 'text' },
    targetId: { type: 'uuid', ref: 'esg_targets', onDelete: 'SET NULL' },
    ownerId: { type: 'uuid', ref: 'users', onDelete: 'SET NULL' },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    tags: { type: 'jsonb' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['pillar'] },
    { columns: ['status'] },
    { columns: ['targetId'] },
    { columns: ['companyId'] },
  ]

  static relations = {
    target: { type: 'belongsTo', model: 'EsgTarget', foreignKey: 'targetId' },
    owner: { type: 'belongsTo', model: 'User', foreignKey: 'ownerId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
  }
}
