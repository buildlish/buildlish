import { eventBus } from '@buildlish/core'
import { AiPolicy } from '../models/AiPolicy.model'
import { AgentHarness } from './AgentHarness'
import { SecurityGate } from './SecurityGate'

/**
 * PolicyRunner — the autonomous loop.
 *
 * Subscribes to BaseModel lifecycle events (`{table}:created`,
 * `{table}:updated`, `{table}:deleted`) and, for each event,
 * dispatches every matching AiPolicy through the AgentHarness.
 *
 * Hard caps are layered on top of the per-tenant AiBudget so a
 * misconfiguration can't loop forever:
 *
 *   - per-(policy,recordId) cooldown — honours AiPolicy.cooldownSeconds
 *   - per-(policy) hourly rate limit — honours AiPolicy.maxFiresPerHour
 *   - global ceiling: HARD_MAX_FIRES_PER_MINUTE — defends against
 *     bulk imports triggering thousands of policy fires.
 *
 * Identity for a fire is resolved in this order:
 *
 *   1. policy.runAsUserId (explicit override on the row)
 *   2. policy.runAsExpression evaluated against the record (e.g.
 *      "record.ownerId")
 *   3. claim = system — agent runs unauthenticated, SecurityGate
 *      filters tools to nothing. Useful for read-only audits.
 *
 * Skip when the policy is missing an agent or the record is
 * obviously bogus. Failures are isolated per-policy — one bad
 * policy can't break the runner.
 */
export class PolicyRunner {
  private static HARD_MAX_FIRES_PER_MINUTE = 100
  private static unsubscribers: Array<() => void> = []
  private static recentFires = new Map<string, number[]>() // key → list of unix-ms timestamps
  private static globalFires: number[] = []

  /** Wire the runner to the event bus. Idempotent — calling again
   *  removes the previous subscriptions before re-subscribing. */
  static start(): void {
    this.stop()
    // Catch-all wildcard subscription so we don't have to enumerate
    // every model table at boot. EventBus emits '*' with `{ event, ...payload }`.
    this.unsubscribers.push(eventBus.subscribe('*', async (payload: any) => {
      const eventName = payload?.event as string | undefined
      if (!eventName) return
      const match = eventName.match(/^(.+):(created|updated|deleted)$/)
      if (!match) return
      const [, table, action] = match
      if (!table || !action) return
      // Skip our own audit log to avoid recursive fires.
      if (table === 'ai_runs' || table === 'ai_policies' || table === 'ai_skills') return
      await this.dispatch(table, action as 'created' | 'updated' | 'deleted', payload)
    }))
  }

  /** Tear down the subscriptions and clear in-memory rate counters. */
  static stop(): void {
    for (const u of this.unsubscribers) {
      try { u() } catch { /* ignore */ }
    }
    this.unsubscribers = []
    this.recentFires.clear()
    this.globalFires = []
  }

  /** Public for testing. */
  static async dispatch(
    table: string,
    action: 'created' | 'updated' | 'deleted',
    payload: { data: any; tenantId?: string; userId?: string },
  ): Promise<void> {
    // Pull active policies for this (table, event). Cheap query —
    // SkillRegistry upserts these on boot, so the row count is small.
    let policies: any[] = []
    try {
      policies = await AiPolicy.findAll({
        where: { targetModel: table, event: action, isActive: true },
        limit: 100,
      } as any)
    } catch {
      return // DB unavailable — nothing to do
    }
    if (!Array.isArray(policies) || policies.length === 0) return

    const record = payload?.data?.record || payload?.data
    const recordId = record?.id || record?.uuid || null

    for (const policy of policies) {
      try {
        if (!this.allowFire(policy, recordId)) continue
        const runAsUserId = this.resolveRunAs(policy, record)
        const input = this.buildInput(policy.inputTemplate, record)

        // Branch on dispatch kind. Workflows go through WorkflowExecutor
        // (DAG-driven, identity threaded into nodes via ExecutionContext).
        // Agents go through AgentHarness (LLM-driven, full memory + audit).
        if (policy.workflowCode) {
          await this.dispatchWorkflow(policy, runAsUserId, payload.tenantId, recordId, input)
        } else if (policy.agentCode) {
          const claim: any = runAsUserId
            ? { kind: 'jwt', jwtPayload: { userId: runAsUserId, tenantId: payload.tenantId } }
            : { kind: 'system' }
          const identity = SecurityGate.resolveIdentity(claim, 'policy')
          await AgentHarness.run(identity, {
            agentCode: policy.agentCode,
            triggerType: 'policy',
            triggerRef: recordId || policy.code,
            policyId: policy.id,
            runAsUserId: runAsUserId || undefined,
            input,
            budget: policy.budget || undefined,
          })
        }
      } catch (err) {
        // Per-policy isolation — one bad policy doesn't break the runner.
        // The AiRun row (when present) carries the failure detail.
        void err
      }
    }
  }

  /**
   * Workflow dispatch path. Lazy-loaded so this module doesn't hard-
   * depend on `workflow` being installed; installs without it just
   * never declare workflow-typed policies.
   */
  private static async dispatchWorkflow(
    policy: any,
    runAsUserId: string | null,
    tenantId: string | undefined,
    recordId: string | null,
    input: Record<string, any>,
  ): Promise<void> {
    try {
      // Variable specifier so TS doesn't try to resolve the optional
      // dep at compile time; runtime import succeeds when workflow is
      // present, fails-soft when it isn't.
      const workflowModuleId = '@buildlish/module-workflow'
      const wfMod: any = await import(/* @vite-ignore */ workflowModuleId)

      // Look up the workflow by code so we get its UUID.
      const wfRows: any[] = await wfMod.Workflow.findAll({
        where: { code: policy.workflowCode, status: 'active' },
        limit: 1,
      } as any).catch(() => [])
      const wf = Array.isArray(wfRows) && wfRows.length > 0 ? wfRows[0] : null
      if (!wf) return

      const { WorkflowExecutor } = wfMod
      await WorkflowExecutor.execute(wf.id, input, `policy:${policy.code}`, {
        userId: runAsUserId || undefined,
        tenantId: tenantId || undefined,
      } as any)
      void recordId // currently unused; reserved for future per-record dispatch metadata
    } catch {
      // Soft-fail: workflow module not installed, or executor errored.
      // The policy fire is otherwise indistinguishable from a no-op.
    }
  }

  /** Cooldown + per-policy rate limit + global ceiling check. */
  private static allowFire(policy: any, recordId: string | null): boolean {
    const now = Date.now()

    // Global ceiling (defends bulk operations).
    this.globalFires = this.globalFires.filter(t => now - t < 60_000)
    if (this.globalFires.length >= this.HARD_MAX_FIRES_PER_MINUTE) return false

    // Per-(policy, recordId) cooldown.
    if (policy.cooldownSeconds && policy.cooldownSeconds > 0 && recordId) {
      const cooldownKey = `cd:${policy.id}:${recordId}`
      const last = this.recentFires.get(cooldownKey)?.[0]
      if (last && now - last < policy.cooldownSeconds * 1000) return false
      this.recentFires.set(cooldownKey, [now])
    }

    // Per-policy hourly rate limit.
    if (policy.maxFiresPerHour && policy.maxFiresPerHour > 0) {
      const hourKey = `hr:${policy.id}`
      const fires = (this.recentFires.get(hourKey) || []).filter(t => now - t < 3_600_000)
      if (fires.length >= policy.maxFiresPerHour) return false
      fires.push(now)
      this.recentFires.set(hourKey, fires)
    }

    this.globalFires.push(now)
    return true
  }

  /**
   * Resolve which user the agent runs as. Either the explicit field
   * or a path expression evaluated against the record (e.g.
   * "record.ownerId", "record.assigneeId"). Returns null when
   * neither yields a value — the harness then runs in system mode
   * with read-only tool filtering.
   */
  private static resolveRunAs(policy: any, record: any): string | null {
    if (policy.runAsUserId) return policy.runAsUserId
    if (policy.runAsExpression && record) {
      // Tiny path resolver — "record.foo.bar" → record.foo.bar. We
      // strip the leading "record." for the lookup.
      const path = String(policy.runAsExpression).replace(/^record\./, '')
      const parts = path.split('.')
      let v: any = record
      for (const p of parts) {
        if (v == null) return null
        v = v[p]
      }
      return typeof v === 'string' ? v : null
    }
    return null
  }

  /**
   * Render the policy's input template against the record. Supports
   * `{{record.x.y}}` substitutions. Anything else passes through.
   */
  private static buildInput(template: any, record: any): Record<string, any> {
    if (!template || typeof template !== 'object') return { record }
    const result: Record<string, any> = {}
    for (const [k, v] of Object.entries(template)) {
      if (typeof v === 'string') {
        result[k] = v.replace(/\{\{record\.([\w.]+)\}\}/g, (_m, path) => {
          const parts = path.split('.')
          let cur: any = record
          for (const p of parts) {
            if (cur == null) return ''
            cur = cur[p]
          }
          return cur == null ? '' : String(cur)
        })
      } else {
        result[k] = v
      }
    }
    return result
  }
}
