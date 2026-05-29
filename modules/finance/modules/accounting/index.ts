import { logger, Express, eventBus, TenantContext } from '@buildlish/core'

export * from './models'
export * from './src/PostingEngine'
export * from './src/PostingHelpers'
export * from './src/postingRules'
export { ChartInstaller } from './src/ChartInstaller'
export type { InstallChartOptions, InstallChartResult } from './src/ChartInstaller'
export {
  usGaapChart,
  ksaSocpaChart,
  uaeChart,
  ifrsChart,
  registerChartTemplate,
  getChartTemplate,
  listChartTemplates,
  suggestChartTemplate,
} from './data/chart_templates'
export type { ChartTemplate, ChartAccount, ChartJournal, ChartTaxRow } from './data/chart_templates'
export type { PostingRule, JournalEntrySpec, JournalLineSpec, PostingContext, JournalEntryResult } from './src/types'

export class AccountingModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[accounting] initializing...')

    const { registerAccountingModels } = await import('./models/index.js')
    await registerAccountingModels()

    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()

    // Posting engine — registers built-in sales/purchase/payment/inventory
    // rules, then subscribes to the eventBus so every business event auto-posts.
    const { registerBuiltinPostingRules } = await import('./src/postingRules/index.js')
    const { startPostingEngine, listPostingRules } = await import('./src/PostingEngine.js')
    registerBuiltinPostingRules()
    startPostingEngine()
    logger.info(`[accounting] posting engine ready (${listPostingRules().length} rules)`)

    // Auto-install chart of accounts when a new company is created.
    // The country is suggested from Company.countryCode; the tenant can
    // override by calling installer.install({ templateCode }) explicitly.
    eventBus.on('companies:created', async (payload: any) => {
      const co = payload?.data || payload
      if (!co?.id) return
      try {
        const { suggestChartTemplate, getChartTemplate } = await import('./data/chart_templates/index.js')
        const explicit = co.chartTemplateCode ? getChartTemplate(co.chartTemplateCode) : undefined
        const template = explicit || suggestChartTemplate(co.countryCode, co.currencyCode)
        const { ChartInstaller } = await import('./src/ChartInstaller.js')
        await TenantContext.runAsync({ tenantId: payload.tenantId, userId: payload.userId }, async () => {
          await new ChartInstaller().install({ companyId: co.id, templateCode: template.code, template })
        })
      } catch (err: any) {
        logger.error(`[accounting] auto-install chart for company ${co.id} failed: ${err?.message || err}`, err)
      }
    })

    this.initialized = true
    logger.info('[accounting] initialized')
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
    // ModuleLoader handles `data/*.ts` seeds declared in manifest.json.
    // The CoA itself is per-company; ChartInstaller is invoked on
    // company:created (above) or manually via admin action.
    logger.info('[accounting] seed data loaded via ModuleLoader; CoA installs per-company on companies:created')
  }
}
