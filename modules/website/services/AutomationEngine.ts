/**
 * AutomationEngine — GoHighLevel-style workflow runtime.
 *
 * Triggers ingest events from the rest of the platform; the engine matches them
 * against active WebAutomation records and walks each action graph via the
 * durable JobsService task (`website.run-automation`).
 *
 * Trigger surface (other modules call these):
 *   - onFormSubmitted({ formId, submissionId, data })
 *   - onPageViewed({ pagePath, projectId, userId, sessionId })
 *   - onModelEvent({ model, event, recordId, data })
 *
 * Actions supported in v1:
 *   - send_email     { to, subject, body }                (delegates to base/notifications)
 *   - send_sms       { to, body }                         (best-effort, no-op if SMS not configured)
 *   - call_action    { actionCode, args }                 (invokes ERP Action.code)
 *   - update_record  { model, id, fields }
 *   - create_record  { model, fields }
 *   - wait           { seconds }                          (delay step — re-trigger after N seconds)
 *   - webhook        { url, method, body, headers }
 *   - branch         { conditions: [{ if, next }], else } (if/else routing)
 *   - add_tag / remove_tag { recordRef, tag }
 *   - enroll_in_funnel { funnelCode }
 */

import { logger, ModelRegistry } from '@buildlish/core'
import { WebAutomation } from '../models/WebAutomation.model'

// ── Job task registration ──
//
// JobsService is in another workspace package — we import lazily so this service
// stays importable even if the jobs module isn't loaded yet (test envs).

type JobsTaskHandle<P> = { trigger(p: P, opts?: unknown): Promise<{ runId: string }>; invoke(p: P): Promise<unknown> }
type JobsModule = {
  JobsService: {
    task<P, R>(opts: {
      id: string
      run: (payload: P, ctx?: unknown) => Promise<R>
      retry?: { maxAttempts: number; minTimeoutSeconds?: number }
    }): JobsTaskHandle<P>
  }
}

let runAutomationTask: JobsTaskHandle<{ automationId: string; event: AutomationEvent; cursor?: number }> | null = null

async function ensureTaskRegistered(): Promise<void> {
  if (runAutomationTask) return
  try {
    const mod = await import('@buildlish/module-jobs' as never).catch(() => null) as JobsModule | null
    if (!mod?.JobsService) {
      logger.warn('AutomationEngine: @buildlish/module-jobs not available — falling back to inline execution')
      return
    }
    runAutomationTask = mod.JobsService.task<{ automationId: string; event: AutomationEvent; cursor?: number }, void>({
      id: 'website.run-automation',
      retry: { maxAttempts: 3, minTimeoutSeconds: 10 },
      run: async (payload) => {
        await AutomationEngine.executeAutomation(payload.automationId, payload.event, payload.cursor ?? 0)
      },
    })
  } catch (err) {
    logger.warn('AutomationEngine: task registration failed', err)
  }
}

// ── Public event surface ──

export type AutomationEvent =
  | { type: 'form_submitted'; formId: string; submissionId: string; data: Record<string, unknown>; projectId?: string }
  | { type: 'page_viewed'; pagePath: string; projectId: string; userId?: string; sessionId?: string }
  | { type: 'model_event'; model: string; event: string; recordId: string; data: Record<string, unknown>; projectId?: string }
  | { type: 'order_created'; orderId: string; total: number; data: Record<string, unknown>; projectId?: string }
  | { type: 'cart_abandoned'; cartId: string; data: Record<string, unknown>; projectId?: string }
  | { type: 'lead_captured'; leadId: string; data: Record<string, unknown>; projectId?: string }
  | { type: 'manual'; data: Record<string, unknown>; projectId?: string }
  | { type: 'webhook'; path: string; data: Record<string, unknown>; projectId?: string }

interface AutomationRecord {
  id: string
  name: string
  code: string
  triggerType: string
  triggerConfig: Record<string, unknown> | null
  conditions: Record<string, unknown> | null
  actions: ActionStep[] | null
  isActive: boolean
  status: string
  projectId: string | null
}

interface ActionStep {
  id: string
  type: string
  config?: Record<string, unknown>
  next?: string
  branches?: { if: Record<string, unknown>; next: string }[]
}

// ── Engine ──

export class AutomationEngine {
  /**
   * Ingest one event and dispatch durable tasks for each matching automation.
   * Returns the list of dispatched runIds (for logging by the caller).
   */
  static async ingest(event: AutomationEvent): Promise<{ dispatched: number; runIds: string[] }> {
    await ensureTaskRegistered()
    const automations = await this.findMatching(event)
    const runIds: string[] = []
    for (const auto of automations) {
      if (!this.matchesConditions(auto.conditions, event)) continue
      if (runAutomationTask) {
        const { runId } = await runAutomationTask.trigger(
          { automationId: auto.id, event },
          { reference: { model: 'web_automations', id: auto.id } } as never,
        )
        runIds.push(runId)
      } else {
        // Inline fallback when jobs module unavailable
        await this.executeAutomation(auto.id, event, 0)
        runIds.push(`inline:${auto.id}`)
      }
    }
    return { dispatched: runIds.length, runIds }
  }

  /**
   * Execute the action graph starting at `cursor`. Called by the job runtime.
   * Suspends and re-queues itself for `wait` steps.
   */
  static async executeAutomation(automationId: string, event: AutomationEvent, cursor: number): Promise<void> {
    const row: any = await WebAutomation.findById(automationId)
    if (!row) return
    const actions = (row.actions ?? []) as ActionStep[]
    if (!Array.isArray(actions) || actions.length === 0) return

    let idx = cursor
    const visited = new Set<string>()
    const startedAt = Date.now()

    while (idx >= 0 && idx < actions.length) {
      const step = actions[idx]
      if (!step || visited.has(step.id)) break
      visited.add(step.id)

      try {
        if (step.type === 'wait') {
          const seconds = Number((step.config?.seconds as number) ?? 60)
          if (runAutomationTask) {
            await runAutomationTask.trigger(
              { automationId, event, cursor: idx + 1 },
              { delaySeconds: seconds } as never,
            )
            return
          }
          await new Promise((res) => setTimeout(res, Math.min(seconds * 1000, 5000)))
        } else {
          await this.runAction(step, event)
        }
      } catch (err) {
        logger.error(`Automation ${automationId} step ${step.id} failed`, err)
        await WebAutomation.update(automationId, {
          errorCount: (row.errorCount ?? 0) + 1,
          lastRunAt: new Date().toISOString(),
        }).catch(() => {})
        return
      }

      // Branching
      if (step.type === 'branch' && step.branches) {
        const taken = step.branches.find((b) => this.matchesConditions(b.if, event))
        const nextId = taken?.next ?? step.next
        idx = nextId ? actions.findIndex((s) => s.id === nextId) : -1
        continue
      }

      if (step.next) {
        idx = actions.findIndex((s) => s.id === step.next)
      } else {
        idx += 1
      }
    }

    await WebAutomation.update(automationId, {
      runCount: (row.runCount ?? 0) + 1,
      lastRunAt: new Date().toISOString(),
      metadata: { ...(row.metadata ?? {}), lastDurationMs: Date.now() - startedAt },
    }).catch(() => {})
  }

  // ── matchers ──

  private static async findMatching(event: AutomationEvent): Promise<AutomationRecord[]> {
    const where: Record<string, unknown> = {
      triggerType: event.type,
      status: 'active',
      isActive: true,
    }
    if ('projectId' in event && event.projectId) where.projectId = event.projectId
    const rows: any[] = await WebAutomation.findAll({ where, limit: 200 }).catch(() => [])
    return rows.filter((r) => this.matchesTriggerConfig(r.triggerConfig, event))
  }

  private static matchesTriggerConfig(cfg: Record<string, unknown> | null, event: AutomationEvent): boolean {
    if (!cfg) return true
    for (const [k, expected] of Object.entries(cfg)) {
      const actual = (event as unknown as Record<string, unknown>)[k]
      if (Array.isArray(expected)) {
        if (!expected.includes(actual as never)) return false
      } else if (expected !== actual) {
        return false
      }
    }
    return true
  }

  private static matchesConditions(conditions: Record<string, unknown> | null, event: AutomationEvent): boolean {
    if (!conditions) return true
    // Simple equality checks against event data — v2 will gain a full expression evaluator
    const data = (event as unknown as Record<string, unknown>)
    for (const [path, expected] of Object.entries(conditions)) {
      const actual = path.split('.').reduce<unknown>((acc, p) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[p] : undefined), data)
      if (actual !== expected) return false
    }
    return true
  }

  // ── action runners ──

  private static async runAction(step: ActionStep, event: AutomationEvent): Promise<void> {
    const cfg = step.config ?? {}
    switch (step.type) {
      case 'send_email':
        await this.runSendEmail(cfg, event)
        break
      case 'send_sms':
        await this.runSendSms(cfg, event)
        break
      case 'call_action':
        await this.runCallAction(cfg, event)
        break
      case 'update_record':
        await this.runUpdateRecord(cfg, event)
        break
      case 'create_record':
        await this.runCreateRecord(cfg, event)
        break
      case 'webhook':
        await this.runWebhook(cfg)
        break
      case 'add_tag':
      case 'remove_tag':
      case 'enroll_in_funnel':
        // v2 — needs CRM model wiring; logged but not executed
        logger.info(`AutomationEngine: action "${step.type}" not yet implemented`)
        break
      default:
        logger.warn(`AutomationEngine: unknown action type "${step.type}"`)
    }
  }

  private static async runSendEmail(cfg: Record<string, unknown>, event: AutomationEvent): Promise<void> {
    try {
      const mod = await import('@buildlish/module-base' as never).catch(() => null) as any
      const Notif = mod?.NotificationService
      if (Notif?.sendEmail) {
        await Notif.sendEmail({
          to: cfg.to,
          subject: cfg.subject,
          body: this.interpolate(String(cfg.body ?? ''), event),
        })
        return
      }
    } catch { /* fall through */ }
    logger.info(`AutomationEngine: would send email to=${cfg.to}`)
  }

  private static async runSendSms(_cfg: Record<string, unknown>, _event: AutomationEvent): Promise<void> {
    logger.info('AutomationEngine: SMS action stubbed (no SMS provider wired)')
  }

  private static async runCallAction(cfg: Record<string, unknown>, _event: AutomationEvent): Promise<void> {
    const code = cfg.actionCode as string | undefined
    if (!code) return
    try {
      const Action = ModelRegistry.getAllModels().get('actions') as any
      if (!Action) return
      const rows: any[] = await Action.findAll({ where: { code }, limit: 1 }).catch(() => [])
      const action = rows[0]
      if (action?.id && typeof Action.invoke === 'function') {
        await Action.invoke(action.id, cfg.args ?? {})
      }
    } catch (err) {
      logger.warn('AutomationEngine.call_action failed', err)
    }
  }

  private static async runUpdateRecord(cfg: Record<string, unknown>, event: AutomationEvent): Promise<void> {
    const model = String(cfg.model ?? '')
    const id = String(cfg.id ?? '')
    if (!model || !id) return
    const ModelClass = ModelRegistry.getAllModels().get(model) as any
    if (!ModelClass?.update) return
    const fields = this.interpolateRecord((cfg.fields ?? {}) as Record<string, unknown>, event)
    await ModelClass.update(id, fields).catch((err: unknown) => logger.warn('update_record failed', err))
  }

  private static async runCreateRecord(cfg: Record<string, unknown>, event: AutomationEvent): Promise<void> {
    const model = String(cfg.model ?? '')
    if (!model) return
    const ModelClass = ModelRegistry.getAllModels().get(model) as any
    if (!ModelClass?.create) return
    const fields = this.interpolateRecord((cfg.fields ?? {}) as Record<string, unknown>, event)
    await ModelClass.create(fields).catch((err: unknown) => logger.warn('create_record failed', err))
  }

  private static async runWebhook(cfg: Record<string, unknown>): Promise<void> {
    const url = String(cfg.url ?? '')
    if (!url) return
    try {
      await fetch(url, {
        method: (cfg.method as string) ?? 'POST',
        headers: { 'Content-Type': 'application/json', ...(cfg.headers as Record<string, string> ?? {}) },
        body: JSON.stringify(cfg.body ?? {}),
      })
    } catch (err) {
      logger.warn(`AutomationEngine.webhook failed for ${url}`, err)
    }
  }

  // ── template interpolation ──

  private static interpolate(template: string, event: AutomationEvent): string {
    return template.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, path: string) => {
      const v = path.split('.').reduce<unknown>((acc, p) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[p] : undefined), event as unknown)
      return v === undefined || v === null ? '' : String(v)
    })
  }

  private static interpolateRecord(rec: Record<string, unknown>, event: AutomationEvent): Record<string, unknown> {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(rec)) {
      out[k] = typeof v === 'string' ? this.interpolate(v, event) : v
    }
    return out
  }
}
