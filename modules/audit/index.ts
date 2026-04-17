import { logger, Express } from '@buildlish/core'

export * from './models'

export class AuditModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      logger.info('Initializing Audit & Compliance module...')

      const { registerAuditModels } = await import('./models/index.js')
      await registerAuditModels()

      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      this.initialized = true
      logger.info('Audit & Compliance module initialized')
    } catch (error) {
      logger.error('Failed to initialize Audit module', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('Generating Audit module APIs...')

      const { ApiRouter } = await import('@buildlish/core')
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })

      // Mount custom audit/compliance routes
      const { auditRoutes } = await import('./src/routes.js')
      const { apiAuthenticate } = await import('@buildlish/core')
      app.use('/api/audit', apiAuthenticate, auditRoutes)

      this.apisGenerated = true
      logger.info('Audit module APIs generated')
    } catch (error) {
      logger.error('Failed to generate Audit module APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('Seeding Audit module data...')

    // Seed default audit policy
    try {
      const { AuditPolicy } = await import('./models/AuditPolicy.model.js')
      const existing = await AuditPolicy.findOne({ code: 'default_all' }).catch(() => null)
      if (!existing) {
        await AuditPolicy.create({
          name: 'Default Audit Policy',
          code: 'default_all',
          description: 'Audit all create, update, delete, and workflow actions across all models',
          targetModels: '*',
          auditCreate: true,
          auditUpdate: true,
          auditDelete: true,
          auditWorkflow: true,
          auditRead: false,
          retentionDays: 0,
          isActive: true,
          sequence: 1,
        }).catch(() => {})
      }
    } catch {
      // Non-critical
    }

    // Seed default compliance checks
    try {
      const { ComplianceCheck } = await import('./models/ComplianceCheck.model.js')
      const defaultChecks = [
        {
          name: 'Inactive Users Check',
          checkType: 'access_review' as const,
          severity: 'warning' as const,
          rule: { check: 'inactive_users', inactiveDays: 90 },
          schedule: '0 0 * * 1',
          isActive: true,
        },
        {
          name: 'Admin Count Check',
          checkType: 'access_review' as const,
          severity: 'info' as const,
          rule: { check: 'admin_count', maxAdmins: 10 },
          schedule: '0 0 * * 1',
          isActive: true,
        },
      ]
      for (const check of defaultChecks) {
        const exists = await ComplianceCheck.findOne({ name: check.name }).catch(() => null)
        if (!exists) {
          await ComplianceCheck.create(check).catch(() => {})
        }
      }
    } catch {
      // Non-critical
    }

    logger.info('Audit module data seeded')
  }
}
