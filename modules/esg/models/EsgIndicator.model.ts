import { BaseModel, Model } from '@buildlish/core'

/**
 * EsgIndicator — a tracked ESG metric/KPI definition (the catalog).
 * e.g. "Scope 1 GHG emissions" (tCO2e), "Female board representation"
 * (%), "Lost-time injury rate". Measurements are recorded as EsgEntry
 * rows against an indicator; targets and emissions can also link here.
 */
@Model({
  tableName: 'esg_indicators',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false,
})
export class EsgIndicator extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true },
    code: { type: 'string' },
    pillar: {
      type: 'enum',
      enumName: 'esg_indicator_pillar_enum',
      enum: ['environmental', 'social', 'governance'],
      required: true,
    },
    category: {
      type: 'enum',
      enumName: 'esg_indicator_category_enum',
      enum: [
        'emissions', 'energy', 'water', 'waste', 'biodiversity', 'materials',
        'diversity', 'health_safety', 'training', 'human_rights', 'labor', 'community',
        'board', 'ethics', 'data_privacy', 'compliance', 'supply_chain', 'other',
      ],
      default: 'other',
    },
    description: { type: 'text' },
    unit: { type: 'string' },
    direction: {
      type: 'enum',
      enumName: 'esg_indicator_direction_enum',
      enum: ['lower_better', 'higher_better', 'on_target'],
      default: 'lower_better',
    },
    frequency: {
      type: 'enum',
      enumName: 'esg_indicator_frequency_enum',
      enum: ['monthly', 'quarterly', 'annual', 'ad_hoc'],
      default: 'quarterly',
    },
    frameworkId: { type: 'uuid', ref: 'esg_frameworks', onDelete: 'SET NULL' },
    frameworkRef: { type: 'string' },
    isActive: { type: 'boolean', default: true },
    ownerId: { type: 'uuid', ref: 'users', onDelete: 'SET NULL' },
    companyId: { type: 'uuid', ref: 'companies', required: true },
    tags: { type: 'jsonb' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['pillar'] },
    { columns: ['category'] },
    { columns: ['frameworkId'] },
    { columns: ['companyId'] },
    { columns: ['isActive'] },
  ]

  static relations = {
    framework: { type: 'belongsTo', model: 'EsgFramework', foreignKey: 'frameworkId' },
    owner: { type: 'belongsTo', model: 'User', foreignKey: 'ownerId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    entries: { type: 'hasMany', model: 'EsgEntry', foreignKey: 'indicatorId' },
    targets: { type: 'hasMany', model: 'EsgTarget', foreignKey: 'indicatorId' },
  }
}
