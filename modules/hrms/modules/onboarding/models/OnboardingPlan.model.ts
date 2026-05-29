import { BaseModel, Model, eventBus, ModelRegistry, logger } from '@buildlish/core'

/**
 * Onboarding plan — an instance of an onboarding template for one
 * person. Owns the rollup (open / completed / overdue counts), the
 * lifecycle dates, and the link back to the applicant/employee.
 */
@Model({
  tableName: 'hr_onboarding_plans',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  acl: true,
})
export class OnboardingPlan extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 80, unique: true },
    name: { type: 'string', length: 300 },
    templateId: { type: 'uuid', reference: { table: 'hr_onboarding_templates', field: 'id', onDelete: 'SET NULL' } },

    journeyType: {
      type: 'enum',
      enumName: 'hr_onb_plan_journey_enum',
      enum: ['onboarding', 'offboarding', 'crossboarding', 'reboarding', 'probation_review', 'role_change'],
      required: true,
    },

    employeeId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    applicantId: { type: 'uuid', reference: { table: 'hr_applicants', field: 'id', onDelete: 'SET NULL' } },
    jobPositionId: { type: 'uuid', reference: { table: 'hr_job_positions', field: 'id', onDelete: 'SET NULL' } },
    departmentId: { type: 'uuid', reference: { table: 'hr_departments', field: 'id', onDelete: 'SET NULL' } },
    managerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    buddyId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    mentorId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },
    hrBusinessPartnerId: { type: 'uuid', reference: { table: 'hr_employees', field: 'id', onDelete: 'SET NULL' } },

    startDate: { type: 'date' },
    expectedEndDate: { type: 'date' },
    actualEndDate: { type: 'date' },
    durationDays: { type: 'integer' },

    welcomeSentAt: { type: 'datetime' },
    introductionSentAt: { type: 'datetime' },
    pulseScore: { type: 'decimal', precision: 5, scale: 2 },

    totalTasks: { type: 'integer', default: 0 },
    completedTasks: { type: 'integer', default: 0 },
    blockedTasks: { type: 'integer', default: 0 },
    overdueTasks: { type: 'integer', default: 0 },
    progressPercent: { type: 'decimal', precision: 5, scale: 2, default: '0' },
    healthColor: {
      type: 'enum',
      enumName: 'hr_onb_plan_health_enum',
      enum: ['green', 'amber', 'red', 'grey'],
      default: 'grey',
    },

    source: { type: 'string', length: 100 },

    state: {
      type: 'enum',
      enumName: 'hr_onb_plan_state_enum',
      enum: ['draft', 'scheduled', 'in_progress', 'on_hold', 'completed', 'cancelled'],
      default: 'draft',
      required: true,
    },
    notes: { type: 'text' },
    metadata: { type: 'jsonb' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['employeeId'] },
    { columns: ['applicantId'] },
    { columns: ['journeyType'] },
    { columns: ['state'] },
    { columns: ['startDate'] },
  ]

  static async spawnFromTemplate(opts: {
    employeeId: string | null
    applicantId?: string | null
    jobPositionId?: string | null
    departmentId?: string | null
    journeyType: 'onboarding' | 'offboarding' | 'crossboarding' | 'reboarding' | 'probation_review' | 'role_change'
    source?: string
  }): Promise<any> {
    try {
      if (!opts.employeeId && !opts.applicantId) return null

      const PlanModel = ModelRegistry.getAllModels().get('hr_onboarding_plans') as any
      const TemplateModel = ModelRegistry.getAllModels().get('hr_onboarding_templates') as any
      const TaskModel = ModelRegistry.getAllModels().get('hr_onboarding_tasks') as any
      const TemplateTaskModel = ModelRegistry.getAllModels().get('hr_onboarding_template_tasks') as any
      if (!PlanModel || !TemplateModel || !TaskModel || !TemplateTaskModel) return null

      const dedupKey = opts.employeeId ? { employeeId: opts.employeeId } : { applicantId: opts.applicantId }
      const existing: any[] = await PlanModel.findAll({
        where: { ...dedupKey, journeyType: opts.journeyType, state: { $in: ['draft', 'scheduled', 'in_progress'] } } as any,
        limit: 1,
      })
      if (existing.length > 0) return existing[0]

      const tplWhere: any = { journeyType: opts.journeyType, isActive: true }
      const candidates: any[] = await TemplateModel.findAll({ where: tplWhere, limit: 100 })
      const scored = candidates
        .map(t => ({
          tpl: t,
          score:
            (opts.jobPositionId && t.jobPositionId === opts.jobPositionId ? 100 : 0) +
            (opts.departmentId && t.departmentId === opts.departmentId ? 10 : 0) +
            (t.priorityOrder ? -t.priorityOrder : 0),
        }))
        .sort((a, b) => b.score - a.score)
      const template = scored[0]?.tpl
      if (!template) return null

      const code = `ONB-${Date.now()}-${Math.floor(Math.random() * 1000)}`
      const startDate = new Date()
      const expectedEnd = template.durationDays ? new Date(Date.now() + template.durationDays * 86400000) : null

      const plan = await PlanModel.create({
        code,
        name: `${opts.journeyType} — ${template.name}`,
        templateId: template.id,
        journeyType: opts.journeyType,
        employeeId: opts.employeeId,
        applicantId: opts.applicantId,
        jobPositionId: opts.jobPositionId,
        departmentId: opts.departmentId,
        startDate,
        expectedEndDate: expectedEnd,
        durationDays: template.durationDays,
        source: opts.source,
        state: template.autoStart ? 'in_progress' : 'scheduled',
      })

      const tplTasks: any[] = await TemplateTaskModel.findAll({
        where: { templateId: template.id },
        orderBy: { sequence: 'asc' },
        limit: 500,
      })

      let totalTasks = 0
      for (const tt of tplTasks) {
        const offsetMs = (tt.offsetDays || 0) * 86400000
        const dueOffsetMs = (tt.dueOffsetDays || 0) * 86400000
        await TaskModel.create({
          planId: plan.id,
          employeeId: opts.employeeId,
          templateTaskId: tt.id,
          code: tt.code || null,
          name: tt.name,
          description: tt.description,
          stage: tt.stage,
          sequence: tt.sequence,
          taskKind: tt.taskKind,
          assigneeRule: tt.assigneeRule,
          assigneeEmployeeId: tt.specificAssigneeEmployeeId,
          documentTemplateId: tt.documentTemplateId,
          courseCode: tt.courseCode,
          assetCategoryCode: tt.assetCategoryCode,
          accessRoleCode: tt.accessRoleCode,
          integrationKey: tt.integrationKey,
          scheduledDate: new Date(startDate.getTime() + offsetMs),
          dueDate: new Date(startDate.getTime() + dueOffsetMs),
          estimatedMinutes: tt.estimatedMinutes,
          blocksProgression: tt.blocksProgression,
          isMandatory: tt.isMandatory,
          instructions: tt.instructions,
          state: 'open',
        })
        totalTasks += 1
      }
      await PlanModel.update(plan.id, { totalTasks })

      eventBus.emit('onboarding_plan:spawned', { ...plan, totalTasks, templateCode: template.code, source: opts.source })
      return plan
    } catch (e: any) {
      logger.warn(`[hrms.onboarding] spawnFromTemplate failed: ${e?.message}`)
      return null
    }
  }

  static async actionStart(ids: string[]) {
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || !['draft', 'scheduled'].includes(p.state)) continue
      await (this as any).update(id, { state: 'in_progress', startDate: p.startDate || new Date() })
      eventBus.emit('onboarding_plan:started', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} plan(s) started`, type: 'info' as const }
  }

  static async actionComplete(ids: string[]) {
    for (const id of ids) {
      const p: any = await (this as any).findById(id)
      if (!p || p.state === 'completed') continue
      await (this as any).update(id, { state: 'completed', actualEndDate: new Date() })
      eventBus.emit('onboarding_plan:completed', { id, ...p })
    }
    return { effect: 'reload' as const, message: `${ids.length} plan(s) completed`, type: 'success' as const }
  }
}
