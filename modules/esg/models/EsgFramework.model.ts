import { BaseModel, Model } from '@buildlish/core'

/**
 * EsgFramework — a reporting standard / disclosure framework an
 * organization aligns to (GRI, SASB, TCFD, CSRD/ESRS, CDP, UN SDGs).
 * Indicators and reports reference these so disclosures can be mapped
 * back to the standard they satisfy.
 */
@Model({
  tableName: 'esg_frameworks',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: false,
})
export class EsgFramework extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    name: { type: 'string', required: true },
    code: { type: 'string', required: true },
    fullName: { type: 'string' },
    pillar: {
      type: 'enum',
      enumName: 'esg_framework_pillar_enum',
      enum: ['environmental', 'social', 'governance', 'cross_cutting'],
      default: 'cross_cutting',
    },
    description: { type: 'text' },
    version: { type: 'string' },
    website: { type: 'url' },
    isActive: { type: 'boolean', default: true },
    companyId: { type: 'uuid', ref: 'companies' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['pillar'] },
    { columns: ['isActive'] },
  ]

  static relations = {
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' },
    indicators: { type: 'hasMany', model: 'EsgIndicator', foreignKey: 'frameworkId' },
    reports: { type: 'hasMany', model: 'EsgReport', foreignKey: 'frameworkId' },
  }
}
