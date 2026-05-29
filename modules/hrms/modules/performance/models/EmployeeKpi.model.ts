import { BaseModel, Model } from '@buildlish/core'

/**
 * Employee KPI — an instance of a KPI assigned to one employee for one
 * cycle, with a target and tracked actual. Multiple assignments of the
 * same KPI in different cycles are stored as separate rows so the
 * historic series is preserved.
 */
@Model({
  tableName: 'hr_employee_kpis',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class EmployeeKpi extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    kpiId: { type: 'uuid', required: true, reference: { table: 'hr_kpis', field: 'id', onDelete: 'CASCADE' } },
    employeeId: { type: 'uuid', required: true, reference: { table: 'hr_employees', field: 'id', onDelete: 'CASCADE' } },
    cycleId: { type: 'uuid', reference: { table: 'hr_performance_cycles', field: 'id', onDelete: 'SET NULL' } },
    managerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    assignedDate: { type: 'date' },
    targetValue: { type: 'decimal', precision: 18, scale: 4 },
    thresholdMin: { type: 'decimal', precision: 18, scale: 4 },
    thresholdMax: { type: 'decimal', precision: 18, scale: 4 },
    weight: { type: 'decimal', precision: 5, scale: 2, default: '10' },

    actualValue: { type: 'decimal', precision: 18, scale: 4 },
    achievementPercent: { type: 'decimal', precision: 6, scale: 2 },
    score: { type: 'decimal', precision: 5, scale: 2 },
    rating: { type: 'decimal', precision: 5, scale: 2 },
    healthColor: {
      type: 'enum',
      enumName: 'hr_employee_kpi_health_enum',
      enum: ['green', 'amber', 'red', 'grey'],
      default: 'grey',
    },

    lastMeasuredAt: { type: 'datetime' },
    measurementCount: { type: 'integer', default: 0 },
    notes: { type: 'text' },

    state: {
      type: 'enum',
      enumName: 'hr_employee_kpi_state_enum',
      enum: ['draft', 'active', 'paused', 'achieved', 'missed', 'cancelled'],
      default: 'draft',
      required: true,
    },
  }

  static indexes = [
    { columns: ['kpiId'] },
    { columns: ['employeeId'] },
    { columns: ['cycleId'] },
    { columns: ['state'] },
  ]
}
