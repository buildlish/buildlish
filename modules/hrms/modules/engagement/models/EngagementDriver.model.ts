import { BaseModel, Model } from '@buildlish/core'

/**
 * Engagement driver — taxonomy of the named dimensions every survey
 * question + driver score is tagged with. Seeded with the canonical
 * set from the engagement book (leadership, recognition, growth,
 * autonomy, purpose, wellbeing, inclusion, communication, comp,
 * worklife, manager, peers).
 *
 * Companies can add their own (e.g. "remote_culture", "psychological_safety").
 */
@Model({
  tableName: 'hr_engagement_drivers',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EngagementDriver extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    category: {
      type: 'enum',
      enumName: 'hr_engagement_driver_category_enum',
      enum: ['leadership', 'manager_effectiveness', 'recognition', 'growth_development', 'compensation', 'culture', 'communication', 'wellbeing', 'inclusion', 'autonomy', 'purpose_meaning', 'work_life_balance', 'peer_relationships', 'workload', 'tools_resources', 'physical_environment', 'custom'],
      required: true,
    },

    isCorporate: { type: 'boolean', default: true },
    isManagerLevel: { type: 'boolean', default: true },
    isIndividualLevel: { type: 'boolean', default: true },

    impactOnRetention: { type: 'decimal', precision: 5, scale: 2 },
    impactOnPerformance: { type: 'decimal', precision: 5, scale: 2 },

    icon: { type: 'string', length: 60 },
    color: { type: 'string', length: 30 },
    sequence: { type: 'integer', default: 10 },
    isActive: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['category'] },
  ]
}
