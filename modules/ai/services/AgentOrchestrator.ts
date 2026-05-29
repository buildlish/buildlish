import { AgentHarness, type RunOptions, type RunResult } from './AgentHarness'
import { LLMProviderRegistry } from './LLMProviderRegistry'
import { type ResolvedIdentity } from './SecurityGate'
import { AiAgent } from '../models/AiAgent.model'

/**
 * AgentOrchestrator — multi-agent runner on top of AgentHarness.
 *
 * Three orchestration verbs:
 *
 *   - `route()`   — pick the right specialist agent for a task and
 *                   hand off. Uses ModuleAgentRegistry-style intent
 *                   matching when available, otherwise asks an LLM
 *                   router to classify intent over the catalog of
 *                   active AiAgent rows.
 *
 *   - `dispatch()`— run a specific agent with a `parentRunId` link,
 *                   so a calling agent (or workflow node, or the
 *                   AssistantPanel) can spawn it as a child run.
 *
 *   - `fanOut()`  — run many child agents in parallel against
 *                   different inputs (one record per agent, or
 *                   one question per specialist). Returns when all
 *                   finish; respects per-tenant budget caps.
 *
 * Everything goes through `AgentHarness.run()` so security, memory
 * retrieval, budget accounting, and audit apply identically to
 * child runs. The tree is reconstructible from `ai_runs.parent_run_id`.
 *
 * The orchestrator is intentionally small — it doesn't reinvent the
 * harness, it composes it. Sub-agents recursively call back into the
 * orchestrator if they themselves want to fan out further, with
 * `depth` capped to prevent runaway trees.
 */

export interface RouteResult {
  agentCode: string | null
  reason: string
  confidence: number
}

export interface FanOutResult {
  parentRunId: string | null
  children: RunResult[]
}

const HARD_DEPTH_CAP = 4
const HARD_FANOUT_CAP = 20

export class AgentOrchestrator {
  /**
   * Pick the agent best suited to handle `task` from the catalog of
   * active `AiAgent` rows. Returns just the routing decision; the
   * caller decides whether to dispatch (most do via `routeAndRun`).
   *
   * Strategy:
   *   1. If `task.preferredAgentCode` is set and active, use it.
   *   2. Otherwise ask an LLM router with the catalog as a tool-less
   *      classification prompt. Cheap path: uses
   *      `LLMProviderRegistry.routeFor('cheap')` so this doesn't burn
   *      reasoning-model tokens on intent classification.
   *   3. Fall back to first active agent when no router available.
   */
  static async route(task: { description: string; preferredAgentCode?: string }): Promise<RouteResult> {
    if (task.preferredAgentCode) {
      const rows: any[] = await AiAgent.findAll({
        where: { code: task.preferredAgentCode, isActive: true }, limit: 1,
      } as any).catch(() => [])
      if (rows.length > 0) {
        return { agentCode: task.preferredAgentCode, reason: 'caller specified', confidence: 1.0 }
      }
    }

    const agents: any[] = await AiAgent.findAll({ where: { isActive: true }, limit: 50 } as any).catch(() => [])
    if (agents.length === 0) return { agentCode: null, reason: 'no active agents', confidence: 0 }
    if (agents.length === 1) {
      return { agentCode: agents[0].code, reason: 'only one active agent', confidence: 0.9 }
    }

    // LLM router on the cheap-model rail. The prompt asks for a single
    // agent code; we accept the first whitespace-free token in the
    // response that matches the catalog.
    try {
      const providerId = await LLMProviderRegistry.routeFor('cheap')
      const catalog = agents.map((a: any) => `- ${a.code}: ${(a.description || a.name || '').slice(0, 120)}`).join('\n')
      const sys = `You are an intent router. Given the user task and the catalog of available agents, respond with ONLY the agent code best suited to handle the task. No prose.`
      const user = `Task: ${task.description}\n\nAgents:\n${catalog}`
      const result = await LLMProviderRegistry.complete(providerId ?? undefined, {
        messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
        maxTokens: 32,
        temperature: 0,
      })
      const candidate = (result.content || '').trim().split(/\s+/)[0] || ''
      const match = agents.find((a: any) => a.code === candidate)
      if (match) return { agentCode: match.code, reason: 'llm router pick', confidence: 0.85 }
    } catch { /* router failed — fall through */ }

    return { agentCode: agents[0].code, reason: 'fallback to first active', confidence: 0.4 }
  }

  /**
   * Route + run in one call. Returns the run result of the dispatched
   * specialist. Use this when the caller doesn't care about the
   * routing decision itself, just the answer.
   */
  static async routeAndRun(
    identity: ResolvedIdentity,
    task: { description: string; preferredAgentCode?: string; input?: Record<string, any> },
    options: Partial<RunOptions> = {},
  ): Promise<RunResult & { routed: RouteResult }> {
    const routed = await this.route(task)
    if (!routed.agentCode) {
      return {
        runId: '',
        status: 'denied',
        error: `routing failed: ${routed.reason}`,
        routed,
      }
    }
    const result = await AgentHarness.run(identity, {
      triggerType: 'api',
      ...options,
      agentCode: routed.agentCode,
      input: { message: task.description, ...(task.input || {}) },
      role: options.role || 'specialist',
    })
    return { ...result, routed }
  }

  /**
   * Dispatch a specific agent as a child run. The orchestrator's
   * caller is recorded as the parent; the depth budget prevents
   * runaway recursion through `spawn_subagent` chains.
   */
  static async dispatch(
    identity: ResolvedIdentity,
    options: RunOptions & { depth?: number },
  ): Promise<RunResult> {
    const depth = Math.max(0, options.depth || 0)
    if (depth >= HARD_DEPTH_CAP) {
      return { runId: '', status: 'denied', error: `orchestrator depth cap (${HARD_DEPTH_CAP}) exceeded` }
    }
    return AgentHarness.run(identity, {
      ...options,
      role: options.role || 'subagent',
    })
  }

  /**
   * Fan out: run N child agents in parallel, one per input slice.
   * Caller passes a list of `{ agentCode, input }`; we cap the list
   * at HARD_FANOUT_CAP to keep budgets sane even when a buggy parent
   * tries to spawn 10,000 children. The parent run ID is propagated
   * so the UI can render the resulting tree.
   *
   * Budget enforcement: SecurityGate.checkBudget() runs once per
   * child internally, so a tenant at budget cap will see partial
   * fan-out with the rest denied.
   */
  static async fanOut(
    identity: ResolvedIdentity,
    spec: {
      parentRunId?: string
      depth?: number
      children: Array<{ agentCode: string; input?: Record<string, any>; runAsUserId?: string; budget?: RunOptions['budget']; role?: string }>
    },
  ): Promise<FanOutResult> {
    const depth = Math.max(0, spec.depth || 0)
    if (depth >= HARD_DEPTH_CAP) {
      return { parentRunId: spec.parentRunId || null, children: [{ runId: '', status: 'denied', error: 'depth cap' }] }
    }
    const list = (spec.children || []).slice(0, HARD_FANOUT_CAP)
    const results = await Promise.all(list.map(child => AgentHarness.run(identity, {
      agentCode: child.agentCode,
      triggerType: 'api',
      triggerRef: spec.parentRunId ? `subagent:${spec.parentRunId}` : undefined,
      runAsUserId: child.runAsUserId,
      parentRunId: spec.parentRunId,
      role: child.role || 'subagent',
      input: child.input,
      budget: child.budget,
    })))
    return { parentRunId: spec.parentRunId || null, children: results }
  }
}
