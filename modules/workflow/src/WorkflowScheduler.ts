import { logger } from '@buildlish/core'

/**
 * WorkflowScheduler — Manages trigger lifecycle for active workflows.
 * - Schedule triggers: registers CronJobs
 * - Wait node resumption: polls for waiting executions
 */
export class WorkflowScheduler {
  private static started = false
  private static pollInterval: ReturnType<typeof setInterval> | null = null
  private static gatewayUrl: string
  private static internalSecret: string | undefined

  static async start(gatewayUrl: string, internalSecret?: string): Promise<void> {
    if (this.started) return

    this.gatewayUrl = gatewayUrl
    this.internalSecret = internalSecret

    // Poll for waiting executions + escalate overdue approvals every 30 seconds
    this.pollInterval = setInterval(() => {
      this.resumeWaitingExecutions().catch(err =>
        logger.error('[WorkflowScheduler] Resume poll error:', err)
      )
      this.escalateApprovals().catch(err =>
        logger.error('[WorkflowScheduler] Escalation poll error:', err)
      )
    }, 30_000)

    this.started = true
    logger.info('[WorkflowScheduler] Started (30s poll for waiting executions)')
  }

  /**
   * Resume executions that were paused by a Wait node and are now due.
   */
  private static async resumeWaitingExecutions(): Promise<void> {
    try {
      const { WorkflowExecution } = await import('../models/WorkflowExecution.model')
      const { WorkflowExecutor } = await import('./WorkflowExecutor')
      const { db } = await import('@buildlish/core')

      const result = await db.getMany<any>(
        `SELECT id, "workflowid", "inputdata"
         FROM workflow_executions
         WHERE status = 'waiting'
           AND waituntil IS NOT NULL
           AND waituntil <= NOW()
         LIMIT 10`
      )

      for (const exec of result) {
        try {
          logger.info(`[WorkflowScheduler] Resuming execution ${exec.id}`)
          await WorkflowExecutor.execute(
            exec.workflowid,
            exec.inputdata || {},
            'retry',
            {}
          )
          // Mark the old waiting execution as cancelled (replaced by the new one)
          await WorkflowExecution.update(exec.id, { status: 'cancelled' })
        } catch (err: any) {
          logger.error(`[WorkflowScheduler] Failed to resume ${exec.id}: ${err.message}`)
        }
      }
    } catch (err: any) {
      if (!err.message?.includes('does not exist')) {
        logger.error(`[WorkflowScheduler] Poll error: ${err.message}`)
      }
    }
  }

  /**
   * Sweep pending approvals past their due date and escalate them.
   */
  private static async escalateApprovals(): Promise<void> {
    try {
      const { ApprovalEngine } = await import('./ApprovalEngine')
      const res = await ApprovalEngine.escalateOverdue()
      if (res.escalated > 0) {
        logger.info(`[WorkflowScheduler] Escalated ${res.escalated} overdue approval(s)`)
      }
    } catch (err: any) {
      if (!err.message?.includes('does not exist')) {
        logger.warn(`[WorkflowScheduler] Escalation tick error: ${err.message}`)
      }
    }
  }

  static async shutdown(): Promise<void> {
    if (this.pollInterval) {
      clearInterval(this.pollInterval)
      this.pollInterval = null
    }
    this.started = false
    logger.info('[WorkflowScheduler] Stopped')
  }
}
