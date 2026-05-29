import { logger, Express, eventBus, ModelRegistry } from '@buildlish/core'

export * from './models'

export class LifecycleModule {
  private static initialized = false
  private static apisGenerated = false
  private static listenersBound = false

  static async initialize(): Promise<void> {
    if (this.initialized) return
    logger.info('[hrms.lifecycle] initializing...')
    const { registerLifecycleModels } = await import('./models/index.js')
    await registerLifecycleModels()
    const { BaseModel } = await import('@buildlish/core')
    await BaseModel.createAllTables()
    this.bindIntegrations()
    this.initialized = true
    logger.info('[hrms.lifecycle] initialized')
  }

  /**
   * Auto-log every lifecycle event into the polymorphic
   * `hr_employee_change_events` ledger. ERPNext spreads property
   * history across per-doctype tables (`employee_property_history`
   * appears as child of promotion AND transfer, separately); we
   * collapse to one table so "show me everything that ever changed for
   * employee X" is one query.
   */
  private static bindIntegrations(): void {
    if (this.listenersBound) return
    this.listenersBound = true

    const log = async (eventType: string, source: string, sourceId: string, employeeId: string, payload: any) => {
      try {
        const EventModel = ModelRegistry.getAllModels().get('hr_employee_change_events') as any
        if (!EventModel || !employeeId) return
        await EventModel.create({
          employeeId,
          eventType,
          sourceTable: source,
          sourceId,
          effectiveDate: payload?.effectiveDate || payload?.promotionDate || payload?.transferDate || new Date(),
          changes: payload?.changes || payload || null,
          summary: payload?.summary || null,
        })
      } catch (e: any) {
        logger.warn(`[hrms.lifecycle] change event log failed: ${e?.message}`)
      }
    }

    eventBus.on('employee_promotion:approved',  (p: any) => log('promotion',  'hr_employee_promotions', p.id, p.employeeId, p))
    eventBus.on('employee_transfer:approved',   (p: any) => log('transfer',   'hr_employee_transfers',  p.id, p.employeeId, p))
    eventBus.on('appointment_letter:issued',    (p: any) => log('appointment_letter', 'hr_appointment_letters', p.id, p.employeeId, p))
    eventBus.on('grievance:resolved',           (p: any) => log('grievance',  'hr_employee_grievances', p.id, p.employeeId, p))
    eventBus.on('fnf:settled',                  (p: any) => log('fnf_settlement', 'hr_full_and_final_statements', p.id, p.employeeId, p))
    eventBus.on('salary_revision:effective',    (p: any) => log('salary_revision', 'hr_salary_revisions', p.id, p.employeeId, p))
    eventBus.on('employee:activated',           (p: any) => log('activated',  'hr_employees', p.id, p.id, p))
    eventBus.on('employee:terminated',          (p: any) => log('terminated', 'hr_employees', p.id, p.id, p))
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
    logger.info('[hrms.lifecycle] no seed data yet')
  }
}
