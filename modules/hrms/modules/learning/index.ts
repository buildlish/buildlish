import { logger, Express, eventBus, ModelRegistry } from '@buildlish/core'

export * from './models'

export class LearningModule {
  private static initialized = false
  private static apisGenerated = false
  private static listenersBound = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[hrms.learning] initializing...')
    const { registerLearningModels } = await import('./models/index.js')
    await registerLearningModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.bindIntegrations()
    this.initialized = true
    logger.info('[hrms.learning] initialized')
  }

  /**
   * Cross-module integration:
   *   - When an onboarding task with kind=training_enrollment completes,
   *     auto-create an enrollment for the linked course (if it doesn't
   *     already exist).
   *   - When a learning record is marked completed and the course
   *     declares skill outcomes, upsert matching rows in
   *     `hr_employee_skills` so the employee's profile reflects the
   *     new competency.
   */
  private static bindIntegrations(): void {
    if (this.listenersBound) return
    this.listenersBound = true

    eventBus.on('onboarding_task:completed', async (payload: any) => {
      try {
        if (payload?.taskKind !== 'training_enrollment' || !payload?.courseCode || !payload?.employeeId) return
        const CourseModel = ModelRegistry.getAllModels().get('hr_courses') as any
        const EnrollmentModel = ModelRegistry.getAllModels().get('hr_learning_enrollments') as any
        if (!CourseModel || !EnrollmentModel) return
        const courses: any[] = await CourseModel.findAll({ where: { code: payload.courseCode }, limit: 1 })
        const course = courses[0]
        if (!course) return
        const existing: any[] = await EnrollmentModel.findAll({
          where: { courseId: course.id, employeeId: payload.employeeId, state: { $in: ['enrolled', 'in_progress'] } } as any,
          limit: 1,
        })
        if (existing.length > 0) return
        await EnrollmentModel.create({
          courseId: course.id,
          employeeId: payload.employeeId,
          enrolledAt: new Date(),
          enrollmentSource: 'onboarding',
          mandatory: true,
          state: 'enrolled',
        })
      } catch (e: any) {
        logger.warn(`[hrms.learning] onboarding_task:completed hook failed: ${e?.message}`)
      }
    })

    eventBus.on('learning_record:completed', async (payload: any) => {
      try {
        if (!payload?.employeeId || !payload?.courseId) return
        const CourseModel = ModelRegistry.getAllModels().get('hr_courses') as any
        const SkillModel = ModelRegistry.getAllModels().get('hr_employee_skills') as any
        if (!CourseModel || !SkillModel) return
        const course = await (CourseModel as any).findById(payload.courseId)
        if (!course || !Array.isArray(course.skillOutcomes) || course.skillOutcomes.length === 0) return
        for (const outcome of course.skillOutcomes) {
          const skillName = typeof outcome === 'string' ? outcome : outcome?.skill
          const level = typeof outcome === 'string' ? null : outcome?.level
          if (!skillName) continue
          const existing: any[] = await SkillModel.findAll({
            where: { employeeId: payload.employeeId, skillName },
            limit: 1,
          })
          if (existing.length > 0) {
            if (level) await SkillModel.update(existing[0].id, { level })
            continue
          }
          await SkillModel.create({
            employeeId: payload.employeeId,
            skillName,
            level: level || 'beginner',
            source: 'training',
            acquiredAt: new Date(),
          })
        }
      } catch (e: any) {
        logger.warn(`[hrms.learning] learning_record:completed hook failed: ${e?.message}`)
      }
    })

    eventBus.on('appraisal:closed', async (payload: any) => {
      try {
        if (!payload?.employeeId || !payload?.pipRecommended) return
        const CourseModel = ModelRegistry.getAllModels().get('hr_courses') as any
        const EnrollmentModel = ModelRegistry.getAllModels().get('hr_learning_enrollments') as any
        if (!CourseModel || !EnrollmentModel) return
        const pipCourses: any[] = await CourseModel.findAll({
          where: { isPipDefault: true, isActive: true },
          limit: 10,
        })
        for (const c of pipCourses) {
          await EnrollmentModel.create({
            courseId: c.id,
            employeeId: payload.employeeId,
            enrolledAt: new Date(),
            enrollmentSource: 'pip',
            mandatory: true,
            state: 'enrolled',
          })
        }
      } catch (e: any) {
        logger.warn(`[hrms.learning] appraisal:closed PIP hook failed: ${e?.message}`)
      }
    })
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()
    const { ApiRouter } = await import('@buildlish/core')
    await ApiRouter.mount(app, {
      prefix: '/api/v1',
      enableAuth: true,
      enableValidation: true,
      enablePagination: true,
      enableSorting: true,
      enableFiltering: true,
    })
    this.apisGenerated = true
  }

  static async seed(): Promise<void> {
    logger.info('[hrms.learning] no seed data yet')
  }
}
