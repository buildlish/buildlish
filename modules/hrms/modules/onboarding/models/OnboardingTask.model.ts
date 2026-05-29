import { BaseModel, Model, eventBus } from '@buildlish/core'

/**
 * Onboarding task — a single materialised step from a template. Carries
 * its own assignee, due date, completion proof and integration link
 * (the document it issued, the asset it provisioned, the course it
 * enrolled in). Marking a blocking task complete is what advances the
 * plan's progression.
 */
@Model({
  tableName: 'hr_onboarding_tasks',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class OnboardingTask extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    planId: { type: 'uuid', required: true, reference: { table: 'hr_onboarding_plans', field: 'id', onDelete: 'CASCADE' } },
    templateTaskId: { type: 'uuid', reference: { table: 'hr_onboarding_template_tasks', field: 'id', onDelete: 'SET NULL' } },
    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    code: { type: 'string', length: 60 },
    name: { type: 'string', required: true, length: 300 },
    description: { type: 'text' },

    stage: {
      type: 'enum',
      enumName: 'hr_onb_task_stage_enum',
      enum: ['pre_day_one', 'day_one', 'first_week', 'first_month', 'probation', 'ongoing', 'last_week', 'last_day', 'post_exit'],
      default: 'day_one',
    },
    sequence: { type: 'integer', default: 10 },

    taskKind: {
      type: 'enum',
      enumName: 'hr_onb_task_kind_enum',
      enum: ['document_request', 'document_issue', 'asset_assignment', 'access_provision', 'training_enrollment', 'meeting_schedule', 'introduction', 'system_setup', 'orientation', 'policy_acknowledgement', 'background_check', 'pre_employment_medical', 'goal_setting', 'survey', 'manual_task', 'integration_trigger'],
      default: 'manual_task',
    },

    assigneeRule: {
      type: 'enum',
      enumName: 'hr_onb_task_assignee_rule_enum',
      enum: ['manager', 'skip_manager', 'hr_business_partner', 'it', 'security', 'finance', 'facilities', 'buddy', 'mentor', 'employee_self', 'department_head', 'specific_employee'],
    },
    assigneeEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    delegatedToEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    scheduledDate: { type: 'date' },
    dueDate: { type: 'date' },
    completedAt: { type: 'datetime' },
    completedByEmployeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    skippedAt: { type: 'datetime' },
    skipReason: { type: 'string', length: 300 },

    estimatedMinutes: { type: 'integer' },
    actualMinutes: { type: 'integer' },

    blocksProgression: { type: 'boolean', default: false },
    isMandatory: { type: 'boolean', default: true },
    notifyEmployee: { type: 'boolean', default: true },
    notifyAssignee: { type: 'boolean', default: true },

    documentTemplateId: { type: 'uuid', reference: { table: 'hr_document_templates', field: 'id', onDelete: 'SET NULL' } },
    documentId: { type: 'uuid', reference: { table: 'hr_documents', field: 'id', onDelete: 'SET NULL' } },
    documentRequestId: { type: 'uuid', reference: { table: 'hr_document_requests', field: 'id', onDelete: 'SET NULL' } },
    courseCode: { type: 'string', length: 100 },
    enrollmentId: { type: 'uuid' },
    assetCategoryCode: { type: 'string', length: 100 },
    assetAssignmentId: { type: 'uuid' },
    accessRoleCode: { type: 'string', length: 100 },
    integrationKey: { type: 'string', length: 200 },
    integrationStatus: { type: 'string', length: 100 },
    integrationPayload: { type: 'jsonb' },

    instructions: { type: 'text' },
    completionEvidenceUrl: { type: 'string', length: 500 },
    completionNote: { type: 'text' },

    state: {
      type: 'enum',
      enumName: 'hr_onb_task_state_enum',
      enum: ['open', 'in_progress', 'awaiting_action', 'completed', 'skipped', 'blocked', 'cancelled', 'overdue'],
      default: 'open',
      required: true,
    },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['planId', 'sequence'] },
    { columns: ['employeeId'] },
    { columns: ['assigneeEmployeeId'] },
    { columns: ['state'] },
    { columns: ['dueDate'] },
  ]

  static async actionMarkComplete(ids: string[]) {
    for (const id of ids) {
      const t: any = await (this as any).findById(id)
      if (!t || t.state === 'completed') continue
      await (this as any).update(id, { state: 'completed', completedAt: new Date() })
      eventBus.emit('onboarding_task:completed', { id, ...t })
    }
    return { effect: 'reload' as const, message: `${ids.length} task(s) completed`, type: 'success' as const }
  }

  static async actionSkip(ids: string[]) {
    for (const id of ids) {
      const t: any = await (this as any).findById(id)
      if (!t || ['completed', 'skipped', 'cancelled'].includes(t.state)) continue
      await (this as any).update(id, { state: 'skipped', skippedAt: new Date() })
      eventBus.emit('onboarding_task:skipped', { id, ...t })
    }
    return { effect: 'reload' as const, message: `${ids.length} task(s) skipped`, type: 'warning' as const }
  }
}
