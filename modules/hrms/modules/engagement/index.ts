import { logger, Express, eventBus } from '@buildlish/core'

export * from './models'

export class EngagementModule {
  private static initialized = false
  private static apisGenerated = false
  private static listenersBound = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[hrms.engagement] initializing...')
    const { registerEngagementModels } = await import('./models/index.js')
    await registerEngagementModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.bindIntegrations()
    this.initialized = true
    logger.info('[hrms.engagement] initialized')
  }

  /**
   * When a survey response is submitted, refresh the rolling
   * `EngagementScore` for the respondent so the retention module's
   * risk model and the manager dashboard reflect the latest signal
   * without batch waits.
   */
  private static bindIntegrations(): void {
    if (this.listenersBound) return
    this.listenersBound = true

    eventBus.on('survey_response:submitted', async (payload: any) => {
      try {
        const { EngagementScore } = await import('./models/EngagementScore.model.js')
        await (EngagementScore as any).recompute({
          employeeId: payload.employeeId,
          campaignId: payload.campaignId,
        })
      } catch (e: any) {
        logger.warn(`[hrms.engagement] survey_response hook failed: ${e?.message}`)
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
    logger.info('[hrms.engagement] no seed data yet')
  }
}
