import { logger, Express, eventBus } from '@buildlish/core'

export * from './models'

export class TotalRewardsModule {
  private static initialized = false
  private static apisGenerated = false
  private static listenersBound = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[hrms.totalrewards] initializing...')
    const { registerTotalRewardsModels } = await import('./models/index.js')
    await registerTotalRewardsModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.bindIntegrations()
    this.initialized = true
    logger.info('[hrms.totalrewards] initialized')
  }

  /**
   * Auto-check pay equity at the point of submission of an increment
   * proposal. If the proposal worsens an existing gap in the
   * comparable peer cohort, fire a `pay_equity:gap_flagged` event so
   * the comp module can surface the warning to the approver BEFORE
   * approval — not after the fact.
   */
  private static bindIntegrations(): void {
    if (this.listenersBound) return
    this.listenersBound = true

    eventBus.on('increment_proposal:submitted', async (payload: any) => {
      try {
        const { PayEquityCheck } = await import('./models/PayEquityCheck.model.js')
        await (PayEquityCheck as any).runForProposal({
          proposalId: payload.id,
          employeeId: payload.employeeId,
          proposedBase: payload.proposedBase,
        })
      } catch (e: any) {
        logger.warn(`[hrms.totalrewards] increment_proposal hook failed: ${e?.message}`)
      }
    })

    eventBus.on('salary_revision:effective', async (payload: any) => {
      try {
        const { TotalRewardsStatement } = await import('./models/TotalRewardsStatement.model.js')
        await (TotalRewardsStatement as any).regenerate({ employeeId: payload.employeeId })
      } catch (e: any) {
        logger.warn(`[hrms.totalrewards] salary_revision hook failed: ${e?.message}`)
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
    logger.info('[hrms.totalrewards] no seed data yet')
  }
}
