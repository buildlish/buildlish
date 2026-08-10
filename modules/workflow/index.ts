import { logger, Express } from '@buildlish/core'

export * from './models'

export class WorkflowModule {
  private static initialized = false
  private static apisGenerated = false

  static async initialize(): Promise<void> {
    if (this.initialized) return

    try {
      logger.info('[Workflow] Initializing Workflow module...')

      // 1. Register models
      const { registerWorkflowModels } = await import('./models/index.js')
      await registerWorkflowModels()

      // 2. Create tables
      const { BaseModel } = await import('@buildlish/core')
      await BaseModel.createAllTables()

      // 3. Register built-in node types
      const { registerBuiltinNodes } = await import('./src/nodes/index.js')
      registerBuiltinNodes()

      // 4. Initialize MCP bridge (register workflow tools)
      const { WorkflowMCPBridge } = await import('./src/WorkflowMCPBridge.js')
      await WorkflowMCPBridge.registerAll()

      // 5. Resume any executions interrupted by the previous process
      // crash/restart. Inngest-style durability: each per-node result
      // was persisted on the way through, so resume picks up at the
      // first node that didn't complete. Errors are isolated per-run.
      try {
        const { WorkflowExecutor } = await import('./src/WorkflowExecutor.js')
        const stats = await WorkflowExecutor.resumeInterrupted()
        if (stats.resumed > 0 || stats.failed > 0) {
          logger.info(`[Workflow] Resumed ${stats.resumed} interrupted execution(s), ${stats.failed} marked failed`)
        }
      } catch (resumeErr) {
        logger.warn('[Workflow] Resume sweep failed; new runs will still work', resumeErr)
      }

      this.initialized = true
      logger.info('[Workflow] Workflow module initialized')
    } catch (error) {
      logger.error('[Workflow] Failed to initialize', error)
      throw error
    }
  }

  static async generateApis(app: Express): Promise<void> {
    if (this.apisGenerated) return
    if (!this.initialized) await this.initialize()

    try {
      logger.info('[Workflow] Generating APIs...')

      const { ApiRouter } = await import('@buildlish/core')
      await ApiRouter.mount(app, {
        prefix: '/api/v1',
        enableAuth: true,
        enableValidation: true,
        enablePagination: true,
        enableSorting: true,
        enableFiltering: true,
      })

      // Mount custom workflow routes (webhook receiver, manual execute)
      const { workflowRoutes } = await import('./routes/workflow.js')
      const { apiAuthenticate } = await import('@buildlish/core')
      app.use('/api/workflow', apiAuthenticate, workflowRoutes)

      // Register queue handlers for durable workflow jobs. Today:
      //   • workflow_escalation — fires at an approval's `dueAt` and
      //     calls ApprovalEngine.escalateApproval(id). Idempotent on
      //     the approval id (see scheduleEscalationJob).
      // Best-effort: skipped if the queue module isn't installed,
      // and the 30s WorkflowScheduler poller is the safety net.
      try {
        const { QueueProcessor } = await import('@buildlish/module-queue')
        QueueProcessor.registerHandler('workflow_escalation', async (job: any) => {
          const approvalId = job?.payload?.approvalId
          if (!approvalId) throw new Error('workflow_escalation requires payload.approvalId')
          const { ApprovalEngine } = await import('./src/ApprovalEngine.js')
          const escalated = await ApprovalEngine.escalateApproval(String(approvalId))
          return { approvalId, escalated }
        })
        logger.info('[Workflow] Registered queue handler: workflow_escalation')
      } catch (err: any) {
        logger.debug(`[Workflow] queue handler registration skipped: ${err?.message || err}`)
      }

      this.apisGenerated = true
      logger.info('[Workflow] APIs generated')
    } catch (error) {
      logger.error('[Workflow] Failed to generate APIs', error)
      throw error
    }
  }

  static async seed(): Promise<void> {
    logger.info('[Workflow] Seeding data...')
    logger.info('[Workflow] Data seeded')
  }

  static async startScheduler(gatewayUrl?: string, internalSecret?: string): Promise<void> {
    try {
      const { WorkflowScheduler } = await import('./src/WorkflowScheduler.js')
      await WorkflowScheduler.start(
        gatewayUrl || process.env.GATEWAY_URL || 'http://localhost:3002',
        internalSecret || process.env.INTERNAL_SECRET
      )
    } catch (err: any) {
      logger.error('[Workflow] Failed to start scheduler:', err.message)
    }
  }
}
