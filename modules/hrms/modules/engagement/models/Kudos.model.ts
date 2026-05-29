import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Kudos — peer-to-peer recognition (HiBob's "shoutouts", 15Five's
 * "high-fives"). Tied to company values so kudos build the culture
 * narrative AND surface as evidence in the appraisal `manager review`
 * tab via smart-button on Employee.
 */
@Model({
  tableName: 'hr_kudos',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Kudos extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    fromEmployeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    toEmployeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },

    headline: { type: 'string', length: 200 },
    message: { type: 'text' },

    valueTags: { type: 'jsonb' },
    companyValueCode: { type: 'string', length: 60 },
    appraisalCycleId: { type: 'uuid', reference: { table: 'hr_performance_cycles', field: 'id', onDelete: 'SET NULL' } },
    goalId: { type: 'uuid', reference: { table: 'hr_goals', field: 'id', onDelete: 'SET NULL' } },
    projectCode: { type: 'string', length: 100 },

    kudosType: {
      type: 'enum',
      enumName: 'hr_kudos_type_enum',
      enum: ['shoutout', 'appreciation', 'milestone', 'going_above', 'great_teamwork', 'great_leadership', 'great_innovation', 'great_quality', 'great_speed', 'living_our_values', 'customer_love', 'other'],
      default: 'shoutout',
    },

    isPublic: { type: 'boolean', default: true },
    notifyManager: { type: 'boolean', default: true },
    pinnedToFeed: { type: 'boolean', default: false },

    reactionCount: { type: 'integer', default: 0 },
    reactions: { type: 'jsonb' },
    visibleToDepartmentIds: { type: 'jsonb' },

    awardId: { type: 'uuid', reference: { table: 'hr_recognition_awards', field: 'id', onDelete: 'SET NULL' } },
    monetaryPoints: { type: 'integer', default: 0 },
    monetaryAmount: { type: 'decimal', precision: 18, scale: 2 },
    currencyCode: { type: 'string', length: 10 },

    state: {
      type: 'enum',
      enumName: 'hr_kudos_state_enum',
      enum: ['posted', 'flagged_for_review', 'hidden', 'deleted'],
      default: 'posted',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['toEmployeeId', 'createdAt'] },
    { columns: ['fromEmployeeId'] },
    { columns: ['kudosType'] },
    { columns: ['companyValueCode'] },
  ]

  static async actionPost(ids: string[]) {
    for (const id of ids) {
      const k: any = await (this as any).findById(id)
      if (!k) continue
      eventBus.emit('kudos:posted', { id, ...k })
    }
    return { effect: 'reload' as const, message: `${ids.length} kudo(s) posted`, type: 'success' as const }
  }
}
