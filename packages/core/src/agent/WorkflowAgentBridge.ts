import { logger } from '../logger'
import { ModelRegistry } from '../model/registry'
import { ModuleAgentRegistry, type WorkflowAgentHook, type WorkflowHookAction } from './ModuleAgent'

/**
 * WorkflowAgentBridge — connects workflow state transitions to agent hooks.
 *
 * When a record moves through a workflow (e.g., lead status: qualified → won),
 * this bridge checks all registered agent workflow hooks and fires matching actions.
 *
 * Integration points:
 * 1. BaseModel.transitionWorkflow() emits an event
 * 2. This bridge listens and evaluates hooks
 * 3. Matching hooks trigger: agent prompts, function calls, record creation, or notifications
 *
 * This is how the system becomes "proactive" — agents don't just respond to user
 * queries, they react to business events automatically.
 */
export class WorkflowAgentBridge {
  private static started = false

  /**
   * Start listening for workflow transition events.
   * Call once during server startup.
   */
  static start(): void {
    if (this.started) return
    this.started = true
    logger.info('WorkflowAgentBridge: listening for workflow transitions')
  }

  /**
   * Called when a record transitions through a workflow.
   * Evaluates all registered hooks and fires matching actions.
   */
  static async onTransition(
    model: string,
    field: string,
    recordId: string,
    from: string,
    to: string,
    record: any
  ): Promise<void> {
    const hooks = ModuleAgentRegistry.getAllWorkflowHooks()

    const matching = hooks.filter(hook => {
      if (hook.model !== model) return false
      if (hook.field !== field) return false
      return this.matchesTransition(hook, from, to)
    })

    if (matching.length === 0) return

    logger.info(`WorkflowAgentBridge: ${matching.length} hook(s) triggered for ${model}.${field}: ${from} → ${to}`)

    // Execute hooks in parallel (non-blocking)
    const results = await Promise.allSettled(
      matching.map(hook => this.executeHook(hook, model, recordId, from, to, record))
    )

    for (const result of results) {
      if (result.status === 'rejected') {
        logger.error(`WorkflowAgentBridge: hook failed for ${model}.${field}`, result.reason)
      }
    }
  }

  // ── Private ──────────────────────────────────────────────────

  private static matchesTransition(hook: WorkflowAgentHook, from: string, to: string): boolean {
    const fromMatch = hook.trigger.from === '*'
      || (Array.isArray(hook.trigger.from) ? hook.trigger.from.includes(from) : hook.trigger.from === from)
    const toMatch = hook.trigger.to === '*'
      || (Array.isArray(hook.trigger.to) ? hook.trigger.to.includes(to) : hook.trigger.to === to)
    return fromMatch && toMatch
  }

  private static async executeHook(
    hook: WorkflowAgentHook,
    model: string,
    _recordId: string,
    from: string,
    to: string,
    record: any
  ): Promise<void> {
    const action = hook.action

    switch (action.type) {
      case 'function':
        await action.handler(record, { from, to })
        break

      case 'create_record':
        await this.executeCreateRecord(action, record, model, from, to)
        break

      case 'notify':
        await this.executeNotify(action, record, model, from, to)
        break

      case 'agent':
        // Agent-type hooks are queued for async processing
        // The agent will be invoked with the transition context
        logger.info(`WorkflowAgentBridge: queued agent action for ${model} ${from}→${to}`)
        // In production, this would go into a job queue.
        // For now, log the intent.
        break
    }
  }

  private static async executeCreateRecord(
    action: Extract<WorkflowHookAction, { type: 'create_record' }>,
    record: any,
    _model: string,
    _from: string,
    _to: string
  ): Promise<void> {
    const TargetModel = ModelRegistry.get(action.targetModel)
    if (!TargetModel) {
      logger.warn(`WorkflowAgentBridge: target model "${action.targetModel}" not found`)
      return
    }

    if (action.requiresApproval) {
      logger.info(`WorkflowAgentBridge: create_record action requires approval — skipping auto-execution`)
      return
    }

    const data: Record<string, any> = {}
    for (const [targetField, sourceExpr] of Object.entries(action.mapping)) {
      if (typeof sourceExpr === 'function') {
        data[targetField] = sourceExpr(record)
      } else if (sourceExpr.startsWith('record.')) {
        const path = sourceExpr.slice(7)
        data[targetField] = record[path]
      } else {
        data[targetField] = sourceExpr
      }
    }

    await TargetModel.create(data)
    logger.info(`WorkflowAgentBridge: created ${action.targetModel} record from workflow hook`)
  }

  private static async executeNotify(
    action: Extract<WorkflowHookAction, { type: 'notify' }>,
    record: any,
    model: string,
    from: string,
    to: string
  ): Promise<void> {
    const message = action.message
      .replace('{model}', model)
      .replace('{from}', from)
      .replace('{to}', to)
      .replace('{name}', record.name || record.id)

    logger.info(`WorkflowAgentBridge: notify ${action.recipients}: ${message}`)
    // In production: use NotificationService to send actual notifications
  }
}
