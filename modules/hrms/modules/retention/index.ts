import { logger, Express, eventBus } from '@buildlish/core'

export * from './models'

export class RetentionModule {
  private static initialized = false
  private static apisGenerated = false
  private static listenersBound = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[hrms.retention] initializing...')
    const { registerRetentionModels } = await import('./models/index.js')
    await registerRetentionModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.bindIntegrations()
    this.initialized = true
    logger.info('[hrms.retention] initialized')
  }

  /**
   * Refresh an employee's retention score whenever an upstream signal
   * fires that could move it: engagement, comp, performance, lifecycle.
   * Every handler is best-effort.
   */
  private static bindIntegrations(): void {
    if (this.listenersBound) return
    this.listenersBound = true

    const recompute = async (employeeId: string | null | undefined, reason: string) => {
      try {
        if (!employeeId) return
        const { EmployeeRetentionScore } = await import('./models/EmployeeRetentionScore.model.js')
        await (EmployeeRetentionScore as any).recompute({ employeeId, reason })
      } catch (e: any) {
        logger.warn(`[hrms.retention] recompute hook (${reason}) failed: ${e?.message}`)
      }
    }

    eventBus.on('survey_response:submitted',        (p: any) => recompute(p?.employeeId, 'survey_response'))
    eventBus.on('weekly_checkin:submitted',         (p: any) => recompute(p?.employeeId, 'weekly_checkin'))
    eventBus.on('one_on_one:cancelled',             (p: any) => recompute(p?.employeeId, 'one_on_one_cancelled'))
    eventBus.on('career_conversation:completed',    (p: any) => recompute(p?.employeeId, 'career_conversation'))
    eventBus.on('salary_revision:effective',        (p: any) => recompute(p?.employeeId, 'salary_revision'))
    eventBus.on('appraisal:closed',                 (p: any) => recompute(p?.employeeId, 'appraisal_closed'))
    eventBus.on('employee_promotion:approved',      (p: any) => recompute(p?.employeeId, 'promotion'))
    eventBus.on('employee_transfer:approved',       (p: any) => recompute(p?.employeeId, 'transfer'))
    eventBus.on('grievance:acknowledged',           (p: any) => recompute(p?.raisedByEmployeeId, 'grievance_raised'))
    eventBus.on('engagement_score:recomputed',      (p: any) => recompute(p?.employeeId, 'engagement_score'))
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
    logger.info('[hrms.retention] no seed data yet')
  }
}
