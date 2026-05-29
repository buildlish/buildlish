import { BaseModel, Model } from '@buildlish/core'

/**
 * Goal check-in — append-only progress log against a goal. Each record
 * captures the value at a point in time + employee narrative + manager
 * acknowledgement, giving a defensible history of progress for the
 * appraisal conversation.
 */
@Model({
  tableName: 'hr_goal_check_ins',
  timestamps: true,
  softDelete: false,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class GoalCheckIn extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    goalId: { type: 'uuid', required: true, reference: { table: 'hr_goals', field: 'id', onDelete: 'CASCADE' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },

    checkInDate: { type: 'date', required: true },
    previousValue: { type: 'decimal', precision: 18, scale: 4 },
    currentValue: { type: 'decimal', precision: 18, scale: 4 },
    progressPercent: { type: 'decimal', precision: 5, scale: 2 },
    confidenceLevel: {
      type: 'enum',
      enumName: 'hr_goal_checkin_confidence_enum',
      enum: ['on_track', 'at_risk', 'off_track', 'blocked'],
    },
    healthColor: {
      type: 'enum',
      enumName: 'hr_goal_checkin_health_enum',
      enum: ['green', 'amber', 'red'],
    },

    summary: { type: 'text' },
    blockers: { type: 'text' },
    nextSteps: { type: 'text' },
    helpNeeded: { type: 'text' },

    managerAckAt: { type: 'datetime' },
    managerAckBy: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    managerNote: { type: 'text' },

    attachments: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['goalId', 'checkInDate'] },
    { columns: ['employeeId'] },
  ]
}
