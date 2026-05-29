import { BaseModel, Model } from '@buildlish/core'

/**
 * Onboarding template task — the per-template checklist row. Carries
 * the assignment routing rule (assigns to manager / buddy / IT / HR /
 * finance / it_lead), the dependency chain (`predecessorCode`), and
 * the linked artefact (a document template to issue, an asset type to
 * hand over, an access role to grant).
 */
@Model({
  tableName: 'hr_onboarding_template_tasks',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class OnboardingTemplateTask extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    templateId: { type: 'uuid', required: true, reference: { table: 'hr_onboarding_templates', field: 'id', onDelete: 'CASCADE' } },
    code: { type: 'string', length: 60 },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    stage: {
      type: 'enum',
      enumName: 'hr_onb_template_task_stage_enum',
      enum: ['pre_day_one', 'day_one', 'first_week', 'first_month', 'probation', 'ongoing', 'last_week', 'last_day', 'post_exit'],
      default: 'day_one',
    },
    sequence: { type: 'integer', default: 10 },

    assigneeRule: {
      type: 'enum',
      enumName: 'hr_onb_template_task_assignee_rule_enum',
      enum: ['manager', 'skip_manager', 'hr_business_partner', 'it', 'security', 'finance', 'facilities', 'buddy', 'mentor', 'employee_self', 'department_head', 'specific_employee'],
      default: 'hr_business_partner',
    },
    specificAssigneeEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    taskKind: {
      type: 'enum',
      enumName: 'hr_onb_template_task_kind_enum',
      enum: ['document_request', 'document_issue', 'asset_assignment', 'access_provision', 'training_enrollment', 'meeting_schedule', 'introduction', 'system_setup', 'orientation', 'policy_acknowledgement', 'background_check', 'pre_employment_medical', 'goal_setting', 'survey', 'manual_task', 'integration_trigger'],
      default: 'manual_task',
    },

    documentTemplateId: { type: 'uuid', reference: { table: 'hr_document_templates', field: 'id', onDelete: 'SET NULL' } },
    courseCode: { type: 'string', length: 100 },
    assetCategoryCode: { type: 'string', length: 100 },
    accessRoleCode: { type: 'string', length: 100 },
    integrationKey: { type: 'string', length: 200 },

    offsetDays: { type: 'integer', default: 0 },
    dueOffsetDays: { type: 'integer', default: 7 },
    estimatedMinutes: { type: 'integer' },

    predecessorCode: { type: 'string', length: 60 },
    blocksProgression: { type: 'boolean', default: false },
    isMandatory: { type: 'boolean', default: true },
    autoComplete: { type: 'boolean', default: false },
    notifyEmployee: { type: 'boolean', default: true },
    notifyAssignee: { type: 'boolean', default: true },

    instructions: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['templateId', 'sequence'] },
    { columns: ['taskKind'] },
  ]
}
