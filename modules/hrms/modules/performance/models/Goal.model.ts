import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Goal — an employee's commitment for a cycle. Supports both
 * traditional SMART goals and OKR-style key results (model as a
 * `keyResultOf` self-reference). Progress is captured via
 * `hr_goal_check_ins` for an audit trail; this record only carries
 * the latest summary.
 */
@Model({
  tableName: 'hr_goals',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Goal extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', length: 60, unique: true },
    title: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    cycleId: { type: 'uuid', reference: { table: 'hr_performance_cycles', field: 'id', onDelete: 'SET NULL' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    managerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    keyResultOfId: { type: 'uuid', reference: { table: 'hr_goals', field: 'id', onDelete: 'CASCADE' } },
    parentGoalId: { type: 'uuid', reference: { table: 'hr_goals', field: 'id', onDelete: 'SET NULL' } },

    goalType: {
      type: 'enum',
      enumName: 'hr_goal_type_enum',
      enum: ['individual', 'team', 'department', 'company', 'okr', 'okr_key_result', 'stretch', 'development', 'project'],
      default: 'individual',
    },
    category: {
      type: 'enum',
      enumName: 'hr_goal_category_enum',
      enum: ['business', 'financial', 'customer', 'operational', 'people', 'learning', 'innovation', 'compliance', 'other'],
      default: 'business',
    },
    measurementType: {
      type: 'enum',
      enumName: 'hr_goal_measurement_type_enum',
      enum: ['percentage', 'currency', 'number', 'boolean', 'milestone', 'narrative'],
      default: 'percentage',
    },

    weight: { type: 'decimal', precision: 5, scale: 2, default: '10' },
    priority: {
      type: 'enum',
      enumName: 'hr_goal_priority_enum',
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },

    startDate: { type: 'date' },
    dueDate: { type: 'date' },
    completedDate: { type: 'date' },

    targetValue: { type: 'decimal', precision: 18, scale: 4 },
    currentValue: { type: 'decimal', precision: 18, scale: 4, default: '0' },
    baselineValue: { type: 'decimal', precision: 18, scale: 4 },
    unitOfMeasure: { type: 'string', length: 60 },
    currencyCode: { type: 'string', length: 10 },

    progressPercent: { type: 'decimal', precision: 5, scale: 2, default: '0' },
    confidenceLevel: {
      type: 'enum',
      enumName: 'hr_goal_confidence_enum',
      enum: ['on_track', 'at_risk', 'off_track', 'blocked', 'unknown'],
      default: 'unknown',
    },
    healthColor: {
      type: 'enum',
      enumName: 'hr_goal_health_enum',
      enum: ['green', 'amber', 'red', 'grey'],
      default: 'grey',
    },

    selfRating: { type: 'decimal', precision: 5, scale: 2 },
    managerRating: { type: 'decimal', precision: 5, scale: 2 },
    finalRating: { type: 'decimal', precision: 5, scale: 2 },
    finalScore: { type: 'decimal', precision: 5, scale: 2 },

    lastCheckInAt: { type: 'datetime' },
    lastCheckInNote: { type: 'text' },
    checkInCount: { type: 'integer', default: 0 },

    visibility: {
      type: 'enum',
      enumName: 'hr_goal_visibility_enum',
      enum: ['private', 'manager', 'team', 'department', 'company'],
      default: 'manager',
    },

    state: {
      type: 'enum',
      enumName: 'hr_goal_state_enum',
      enum: ['draft', 'pending_approval', 'active', 'on_hold', 'achieved', 'partially_achieved', 'missed', 'cancelled', 'archived'],
      default: 'draft',
      required: true,
    },

    tags: { type: 'jsonb' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['cycleId'] },
    { columns: ['employeeId'] },
    { columns: ['managerId'] },
    { columns: ['state'] },
    { columns: ['goalType'] },
    { columns: ['keyResultOfId'] },
    { columns: ['dueDate'] },
  ]

  static async actionSubmit(ids: string[]) {
    for (const id of ids) {
      const g: any = await (this as any).findById(id)
      if (!g || g.state !== 'draft') continue
      await (this as any).update(id, { state: 'pending_approval' })
      eventBus.emit('goal:submitted', { id, ...g })
    }
    return { effect: 'reload' as const, message: `${ids.length} goal(s) submitted`, type: 'info' as const }
  }

  static async actionApprove(ids: string[]) {
    for (const id of ids) {
      const g: any = await (this as any).findById(id)
      if (!g || g.state !== 'pending_approval') continue
      await (this as any).update(id, { state: 'active' })
      eventBus.emit('goal:approved', { id, ...g })
    }
    return { effect: 'reload' as const, message: `${ids.length} goal(s) approved`, type: 'success' as const }
  }

  static async actionMarkAchieved(ids: string[]) {
    for (const id of ids) {
      const g: any = await (this as any).findById(id)
      if (!g || ['achieved', 'cancelled', 'archived'].includes(g.state)) continue
      await (this as any).update(id, { state: 'achieved', completedDate: new Date(), progressPercent: 100 })
      eventBus.emit('goal:achieved', { id, ...g })
    }
    return { effect: 'reload' as const, message: `${ids.length} goal(s) achieved`, type: 'success' as const }
  }

  static async actionCancel(ids: string[]) {
    for (const id of ids) {
      const g: any = await (this as any).findById(id)
      if (!g || g.state === 'cancelled') continue
      await (this as any).update(id, { state: 'cancelled' })
      eventBus.emit('goal:cancelled', { id, ...g })
    }
    return { effect: 'reload' as const, message: `${ids.length} goal(s) cancelled`, type: 'warning' as const }
  }
}
