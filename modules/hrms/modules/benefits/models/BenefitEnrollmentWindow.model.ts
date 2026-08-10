import { BaseModel, Model } from '@buildlish/core'

/**
 * BenefitEnrollmentWindow — the "open enrollment" period during
 * which employees can enroll / re-elect / change plans. Also covers
 * qualifying-life-event (QLE) windows (marriage, birth, divorce,
 * spouse job change) which trigger a per-employee re-election
 * outside the standard window.
 */
@Model({
  tableName: 'hr_benefit_enrollment_windows',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
  ai: {
    description: 'Open enrollment or QLE window — when employees can elect or change benefit plans.',
    module: 'hrms.benefits',
    nameField: 'name',
    summaryFields: ['name', 'kind', 'openFrom', 'openUntil', 'state'],
  },
})
export class BenefitEnrollmentWindow extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    kind: {
      type: 'enum',
      enumName: 'hr_benefit_window_kind_enum',
      enum: ['open_enrollment', 'new_hire', 'qualifying_life_event', 'special_enrollment', 'renewal'],
      required: true,
    },
    planYear: { type: 'integer' },
    branchId: { type: 'uuid', reference: { table: 'hr_branches', field: 'id', onDelete: 'SET NULL' } },
    countryCode: { type: 'string', length: 5 },
    eligiblePlanIds: { type: 'jsonb' },
    eligibleEmployeeIds: { type: 'jsonb' },
    openFrom: { type: 'datetime', required: true },
    openUntil: { type: 'datetime', required: true },
    coverageStartsOn: { type: 'date', required: true },
    coverageEndsOn: { type: 'date' },
    // QLE-specific
    qualifyingEventKind: {
      type: 'enum',
      enumName: 'hr_benefit_qle_kind_enum',
      enum: ['none', 'marriage', 'divorce', 'birth', 'adoption', 'death_of_dependent', 'spouse_job_change', 'loss_of_other_coverage', 'move_service_area', 'medicare_eligible', 'other'],
      default: 'none',
    },
    qualifyingEventDate: { type: 'date' },
    supportingDocumentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },
    // Reminders
    reminderCadenceDays: { type: 'integer', default: 3 },
    lastReminderSentAt: { type: 'datetime' },
    autoDefaultOnClose: { type: 'boolean', default: false, help: 'If true, non-electors get the default plan.' },
    autoDefaultPlanId: { type: 'uuid', reference: { table: 'hr_benefit_plans', field: 'id', onDelete: 'SET NULL' } },
    state: {
      type: 'enum',
      enumName: 'hr_benefit_window_state_enum',
      enum: ['upcoming', 'open', 'closing_soon', 'closed', 'cancelled'],
      default: 'upcoming',
    },
    metadata: { type: 'jsonb' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['kind'] },
    { columns: ['state'] },
    { columns: ['openFrom', 'openUntil'] },
  ]
}
