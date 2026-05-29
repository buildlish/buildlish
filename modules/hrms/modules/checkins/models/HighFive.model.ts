import { BaseModel, Model } from '@buildlish/core'

/**
 * High-five — lightweight peer recognition emitted from within a
 * weekly check-in or 1:1. Distinct from `Kudos` (which is a
 * standalone first-class recognition record visible to the company
 * feed): a HighFive is private context within the
 * employee-manager relationship, not a company-wide post.
 */
@Model({
  tableName: 'hr_high_fives',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class HighFive extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    fromEmployeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    toEmployeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },

    message: { type: 'string', length: 500 },
    valueTag: { type: 'string', length: 60 },

    sourceContext: {
      type: 'enum',
      enumName: 'hr_high_five_source_enum',
      enum: ['weekly_checkin', 'one_on_one', 'standalone', 'survey', 'project_close', 'milestone', 'manager_observation'],
      default: 'weekly_checkin',
    },
    weeklyCheckinId: { type: 'uuid', reference: { table: 'hr_weekly_checkins', field: 'id', onDelete: 'SET NULL' } },
    oneOnOneId: { type: 'uuid', reference: { table: 'hr_one_on_ones', field: 'id', onDelete: 'SET NULL' } },
    upgradedToKudosId: { type: 'uuid', reference: { table: 'hr_kudos', field: 'id', onDelete: 'SET NULL' } },

    isPublic: { type: 'boolean', default: false },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['toEmployeeId', 'createdAt'] },
    { columns: ['fromEmployeeId'] },
    { columns: ['sourceContext'] },
  ]
}
