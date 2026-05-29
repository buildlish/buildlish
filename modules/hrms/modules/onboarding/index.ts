import { logger, Express, eventBus } from '@buildlish/core'

export * from './models'

export class OnboardingModule {
  private static initialized = false
  private static apisGenerated = false
  private static listenersBound = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[hrms.onboarding] initializing...')
    const { registerOnboardingModels } = await import('./models/index.js')
    await registerOnboardingModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.bindIntegrations()
    this.initialized = true
    logger.info('[hrms.onboarding] initialized')
  }

  /**
   * Auto-spawn an onboarding plan when an applicant is hired (no
   * existing employee record needed) and when an existing employee is
   * moved to `onboarding` state — and an offboarding plan when an
   * employee is terminated. Each handler is best-effort and never
   * throws back into the bus.
   */
  private static bindIntegrations(): void {
    if (this.listenersBound) return
    this.listenersBound = true

    eventBus.on('applicant:hired', async (payload: any) => {
      try {
        const { OnboardingPlan } = await import('./models/OnboardingPlan.model.js')
        await (OnboardingPlan as any).spawnFromTemplate({
          employeeId: payload.employeeId || null,
          applicantId: payload.id,
          jobPositionId: payload.jobPositionId,
          departmentId: payload.departmentId,
          journeyType: 'onboarding',
          source: 'applicant_hired',
        })
      } catch (e: any) {
        logger.warn(`[hrms.onboarding] applicant:hired hook failed: ${e?.message}`)
      }
    })

    eventBus.on('employee:onboarding_started', async (payload: any) => {
      try {
        const { OnboardingPlan } = await import('./models/OnboardingPlan.model.js')
        await (OnboardingPlan as any).spawnFromTemplate({
          employeeId: payload.id,
          jobPositionId: payload.jobPositionId,
          departmentId: payload.departmentId,
          journeyType: 'onboarding',
          source: 'employee_onboarding_started',
        })
      } catch (e: any) {
        logger.warn(`[hrms.onboarding] employee:onboarding_started hook failed: ${e?.message}`)
      }
    })

    eventBus.on('employee:notice', async (payload: any) => {
      try {
        const { OnboardingPlan } = await import('./models/OnboardingPlan.model.js')
        await (OnboardingPlan as any).spawnFromTemplate({
          employeeId: payload.id,
          jobPositionId: payload.jobPositionId,
          departmentId: payload.departmentId,
          journeyType: 'offboarding',
          source: 'employee_notice',
        })
      } catch (e: any) {
        logger.warn(`[hrms.onboarding] employee:notice hook failed: ${e?.message}`)
      }
    })

    eventBus.on('employee:terminated', async (payload: any) => {
      try {
        const { OnboardingPlan } = await import('./models/OnboardingPlan.model.js')
        await (OnboardingPlan as any).spawnFromTemplate({
          employeeId: payload.id,
          jobPositionId: payload.jobPositionId,
          departmentId: payload.departmentId,
          journeyType: 'offboarding',
          source: 'employee_terminated',
        })
      } catch (e: any) {
        logger.warn(`[hrms.onboarding] employee:terminated hook failed: ${e?.message}`)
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
    logger.info('[hrms.onboarding] no seed data yet')
  }
}
