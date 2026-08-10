import { BaseModel, Model } from '@buildlish/core'

/**
 * MaintPlan — preventive maintenance schedule. Triggers automatic
 * generation of `maint_requests` either time-based (every 30 days),
 * meter-based (every 500 hours), seasonal (quarterly HVAC), or
 * condition-based (when a sensor crosses a threshold).
 */
@Model({ tableName: 'maint_plans', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class MaintPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    equipmentId: { type: 'uuid', reference: { table: 'maint_equipment', field: 'id', onDelete: 'CASCADE' } },
    appliesToCategoryId: { type: 'uuid', reference: { table: 'maint_equipment_categories', field: 'id', onDelete: 'SET NULL' } },
    teamId: { type: 'uuid', reference: { table: 'maint_teams', field: 'id', onDelete: 'SET NULL' } },
    triggerKind: {
      type: 'enum', enumName: 'maint_plan_trigger_kind_enum',
      enum: ['time_based', 'meter_based', 'time_or_meter_whichever_first', 'time_and_meter_both_required', 'condition_based', 'seasonal', 'manual'],
      required: true, default: 'time_based',
    },
    intervalDays: { type: 'integer' },
    intervalMeterAmount: { type: 'decimal', precision: 18, scale: 4 },
    intervalMeterUnit: { type: 'string', length: 30 },
    seasonalMonthsJson: { type: 'jsonb' },
    conditionExpression: { type: 'string', length: 500 },
    workKind: {
      type: 'enum', enumName: 'maint_plan_work_kind_enum',
      enum: ['inspection', 'lubrication', 'cleaning', 'calibration', 'replacement', 'overhaul', 'safety_check', 'compliance_audit', 'predictive_diagnostic', 'general'],
      default: 'inspection',
    },
    priority: {
      type: 'enum', enumName: 'maint_plan_priority_enum',
      enum: ['critical', 'high', 'medium', 'low'],
      default: 'medium',
    },
    estimatedDurationMinutes: { type: 'integer' },
    instructions: { type: 'text' },
    checklistJson: { type: 'jsonb' },
    requiredPartsJson: { type: 'jsonb' },
    requiredSkillsJson: { type: 'jsonb' },
    leadTimeDays: { type: 'integer', default: 0 },
    lastTriggeredAt: { type: 'datetime' },
    nextTriggerDate: { type: 'date' },
    nextTriggerMeterReading: { type: 'decimal', precision: 18, scale: 4 },
    timesTriggered: { type: 'integer', default: 0 },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['equipmentId', 'isActive'] },
    { columns: ['nextTriggerDate', 'isActive'] },
  ]
}
