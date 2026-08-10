import { BaseModel, Model } from '@buildlish/core'

/**
 * ScheduleForecast — expected staffing demand per branch × date × hour.
 * The auto-scheduler skill treats forecast rows as hard demand: it will
 * always try to fill `requiredHeadcount` before honouring soft
 * preferences. Forecasts can be:
 *
 *   - hand-entered by an operations manager,
 *   - pulled from an upstream demand system (e.g. sales forecast, POS
 *     footfall, appointment book),
 *   - proposed by the ForecastDemandSkill (a follow-up AI skill).
 *
 * `source` records provenance so operators can distinguish
 * human vs AI-proposed vs system-pulled rows.
 */
@Model({
  tableName: 'hr_schedule_forecasts',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Expected staffing demand per branch × date × hour × role — hard input to the shift auto-scheduler.',
    module: 'hrms.attendance',
    nameField: 'branchId',
    summaryFields: ['branchId', 'forecastDate', 'hourOfDay', 'roleTag', 'requiredHeadcount'],
  },
})
export class ScheduleForecast extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    branchId: { type: 'uuid', required: true, reference: { table: 'hr_branches', field: 'id', onDelete: 'CASCADE' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },

    forecastDate: { type: 'date', required: true },
    hourOfDay: { type: 'integer', required: true, help: '0..23. Use 24 wide half-day rows if you don\'t need hour granularity.' },
    slotMinutes: { type: 'integer', default: 60, help: 'Length of the slot the row describes (usually 60).' },

    roleTag: { type: 'string', length: 100, help: 'Role/skill this row demands (e.g. barista, cashier, nurse_rn, driver_hgv). Matches EmployeeShiftPreference.skillTags.' },
    shiftKind: {
      type: 'enum',
      enumName: 'hr_forecast_shift_kind_enum',
      enum: ['open', 'peak', 'lull', 'closed', 'skeleton', 'holiday', 'event', 'seasonal', 'other'],
      default: 'open',
    },

    requiredHeadcount: { type: 'integer', required: true, default: 1 },
    minHeadcount: { type: 'integer' },
    maxHeadcount: { type: 'integer' },
    stretchHeadcount: { type: 'integer', help: 'Ideal staffing if budget allowed.' },

    // Optional predicted-load context that produced the requirement
    predictedFootfall: { type: 'integer' },
    predictedTransactions: { type: 'integer' },
    predictedRevenue: { type: 'decimal', precision: 18, scale: 2 },

    // Provenance
    source: {
      type: 'enum',
      enumName: 'hr_forecast_source_enum',
      enum: ['manual', 'ai_generated', 'sales_forecast', 'pos_footfall', 'appointment_book', 'historical_avg', 'seasonal_model', 'external_import'],
      default: 'manual',
    },
    sourceReference: { type: 'string', length: 300 },
    aiConfidence: { type: 'decimal', precision: 4, scale: 3, help: '0..1 — populated when source=ai_generated.' },
    aiSuggestionId: { type: 'uuid', reference: { table: 'ai_suggestions', field: 'id', onDelete: 'SET NULL' } },
    aiRunId: { type: 'uuid', reference: { table: 'ai_runs', field: 'id', onDelete: 'SET NULL' } },

    // Lifecycle
    isPublished: { type: 'boolean', default: false },
    isLocked: { type: 'boolean', default: false, help: 'Prevents the auto-scheduler from further edits.' },
    notes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['branchId', 'forecastDate', 'hourOfDay'] },
    { columns: ['forecastDate'] },
    { columns: ['roleTag'] },
    { columns: ['source'] },
  ]
}
