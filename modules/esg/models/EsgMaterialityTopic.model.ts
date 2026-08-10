import { BaseModel, Model } from '@buildlish/core'

/**
 * EsgMaterialityTopic — a topic on the double-materiality matrix.
 * Scores `businessImpact` (financial materiality to the company) and
 * `stakeholderImpact` (impact on people/environment) on a 0–10 scale,
 * the standard CSRD/GRI double-materiality lens used to decide which
 * topics are material enough to disclose.
 */
@Model({
  tableName: 'esg_materiality_topics',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false,
})
export class EsgMaterialityTopic extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true },
    pillar: {
      type: 'enum',
      enumName: 'esg_materiality_pillar_enum',
      enum: ['environmental', 'social', 'governance'],
      required: true,
    },
    description: { type: 'text' },
    businessImpact: { type: 'decimal', precision: 4, scale: 1, default: 0 },
    stakeholderImpact: { type: 'decimal', precision: 4, scale: 1, default: 0 },
    priority: {
      type: 'enum',
      enumName: 'esg_materiality_priority_enum',
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    isMaterial: { type: 'boolean', default: false },
    assessmentYear: { type: 'integer' },
    stakeholders: { type: 'jsonb' },
    ownerId: { type: 'uuid', ref: 'users', onDelete: 'SET NULL' },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['pillar'] },
    { columns: ['priority'] },
    { columns: ['isMaterial'] },
    { columns: ['companyId'] },
  ]

  static relations = {
    owner: { type: 'belongsTo', model: 'User', foreignKey: 'ownerId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
  }
}
