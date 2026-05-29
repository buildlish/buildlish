import { logger, Express, eventBus } from '@buildlish/core'

export * from './models'

export class HrDocumentsModule {
  private static initialized = false
  private static apisGenerated = false
  private static listenersBound = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[hrms.documents] initializing...')
    const { registerHrDocumentsModels } = await import('./models/index.js')
    await registerHrDocumentsModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.bindIntegrations()
    this.initialized = true
    logger.info('[hrms.documents] initialized')
  }

  /**
   * Cross-module integration points. We listen for lifecycle events
   * from sibling HR sub-modules and auto-spawn document requests so
   * the new hire / loan applicant / contractor never has to be chased
   * manually for paperwork.
   */
  private static bindIntegrations(): void {
    if (this.listenersBound) return
    this.listenersBound = true

    eventBus.on('applicant:hired', async (payload: any) => {
      try {
        const { DocumentRequest } = await import('./models/DocumentRequest.model.js')
        await (DocumentRequest as any).spawnFromTemplate({
          relatedTable: 'hr_employees',
          relatedId: payload.employeeId || null,
          context: 'onboarding',
          subjectName: payload.name,
          source: 'applicant_hired',
        })
      } catch (e: any) {
        logger.warn(`[hrms.documents] applicant:hired hook failed: ${e?.message}`)
      }
    })

    eventBus.on('employee:onboarding_started', async (payload: any) => {
      try {
        const { DocumentRequest } = await import('./models/DocumentRequest.model.js')
        await (DocumentRequest as any).spawnFromTemplate({
          relatedTable: 'hr_employees',
          relatedId: payload.id,
          context: 'onboarding',
          subjectName: payload.displayName || payload.firstName,
          source: 'employee_onboarding_started',
        })
      } catch (e: any) {
        logger.warn(`[hrms.documents] employee:onboarding_started hook failed: ${e?.message}`)
      }
    })

    eventBus.on('employee:terminated', async (payload: any) => {
      try {
        const { DocumentRequest } = await import('./models/DocumentRequest.model.js')
        await (DocumentRequest as any).spawnFromTemplate({
          relatedTable: 'hr_employees',
          relatedId: payload.id,
          context: 'offboarding',
          source: 'employee_terminated',
        })
      } catch (e: any) {
        logger.warn(`[hrms.documents] employee:terminated hook failed: ${e?.message}`)
      }
    })

    eventBus.on('loan_agreement:disbursed', async (payload: any) => {
      try {
        const { HrDocument } = await import('./models/HrDocument.model.js')
        await (HrDocument as any).create({
          name: `Loan agreement ${payload.code}`,
          documentType: 'loan_agreement',
          relatedTable: 'hr_loan_agreements',
          relatedId: payload.id,
          employeeId: payload.employeeId,
          fileUrl: payload.agreementUrl,
          isStatutory: false,
          state: 'active',
        })
      } catch (e: any) {
        logger.warn(`[hrms.documents] loan_agreement:disbursed hook failed: ${e?.message}`)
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
    logger.info('[hrms.documents] no seed data yet')
  }
}
