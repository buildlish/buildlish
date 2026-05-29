import { BaseModel, Model } from '@buildlish/core'

/**
 * KPI definition — the catalog of measurable indicators an org tracks.
 * Distinct from goals: KPIs are repeatable, role-tied, and can be
 * cascaded down an org hierarchy. Assignment to an employee creates an
 * `hr_employee_kpis` record.
 */
@Model({
  tableName: 'hr_kpis',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class Kpi extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },
    formula: { type: 'text' },
    dataSource: { type: 'string', length: 300 },

    category: {
      type: 'enum',
      enumName: 'hr_kpi_category_enum',
      enum: ['financial', 'customer', 'operational', 'people', 'innovation', 'compliance', 'quality', 'productivity', 'other'],
      default: 'operational',
    },
    perspective: {
      type: 'enum',
      enumName: 'hr_kpi_perspective_enum',
      enum: ['financial', 'customer', 'internal_process', 'learning_growth', 'other'],
      default: 'internal_process',
    },
    measurementType: {
      type: 'enum',
      enumName: 'hr_kpi_measurement_type_enum',
      enum: ['percentage', 'currency', 'number', 'ratio', 'duration_days', 'count', 'index'],
      default: 'number',
    },
    direction: {
      type: 'enum',
      enumName: 'hr_kpi_direction_enum',
      enum: ['higher_is_better', 'lower_is_better', 'target_band'],
      default: 'higher_is_better',
    },

    unitOfMeasure: { type: 'string', length: 60 },
    frequency: {
      type: 'enum',
      enumName: 'hr_kpi_frequency_enum',
      enum: ['daily', 'weekly', 'monthly', 'quarterly', 'half_yearly', 'annual', 'event_based'],
      default: 'monthly',
    },

    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    jobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    ownerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    defaultTarget: { type: 'decimal', precision: 18, scale: 4 },
    defaultThresholdMin: { type: 'decimal', precision: 18, scale: 4 },
    defaultThresholdMax: { type: 'decimal', precision: 18, scale: 4 },
    weight: { type: 'decimal', precision: 5, scale: 2, default: '10' },

    isStrategic: { type: 'boolean', default: false },
    isActive: { type: 'boolean', default: true },

    tags: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['category'] },
    { columns: ['departmentId'] },
    { columns: ['jobPositionId'] },
  ]
}
