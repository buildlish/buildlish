import { LLMProviderRegistry } from './LLMProviderRegistry'
import { AgentHarness, type RunResult } from './AgentHarness'
import { SecurityGate, type ResolvedIdentity } from './SecurityGate'
import { AiPlan } from '../models/AiPlan.model'

/**
 * PlannerService — decompose a goal into a `AiPlan`, then execute.
 *
 * Two methods:
 *
 *   plan(goal, opts)
 *     Calls an LLM (cheap rail by default — planning doesn't need
 *     reasoning model headroom) to produce an array of steps. Returns
 *     a draft AiPlan row. Caller can review/edit before running.
 *
 *   execute(planId, identity)
 *     Walks the plan's `steps` in dependency order. For each step:
 *       - `kind: 'agent'`  → AgentHarness.run(agentCode, input)
 *       - `kind: 'tool'`   → MCPServer.executeTool(toolName, input)
 *     Records every run in `ai_runs` with `parentRunId = plan.rootRunId`
 *     so the run tree is reconstructible. Updates `completedSteps` and
 *     `status` as it goes. Resumable: skips steps already marked
 *     'success'.
 *
 * Step shape (jsonb in AiPlan.steps):
 *   { id, label, kind: 'agent'|'tool', target, input?, dependsOn: string[],
 *     status: 'pending'|'running'|'success'|'failed'|'skipped',
 *     runId?, output?, error? }
 */

export interface PlanStep {
  id: string
  label: string
  kind: 'agent' | 'tool'
  target: string
  input?: Record<string, any>
  dependsOn?: string[]
  status: 'pending' | 'running' | 'success' | 'failed' | 'skipped'
  runId?: string
  output?: any
  error?: string
}

export interface PlanInput {
  goal: string
  subjectModel?: string
  subjectId?: string
  plannerAgentCode?: string
  rootRunId?: string
  requireApproval?: boolean
  /** Hint passed to the planner LLM about what agents/tools exist. */
  catalog?: { agents?: string[]; tools?: string[] }
}

const HARD_MAX_STEPS = 25

export class PlannerService {
  /**
   * Generate a draft plan. Cheap-model rail by default. Returns the
   * persisted AiPlan row in `status='draft'`.
   */
  static async plan(input: PlanInput): Promise<any> {
    const providerId = await LLMProviderRegistry.routeFor('cheap')
    const sys = `You are a planning agent. Decompose the goal into an ordered list of steps as a JSON array.
Each step: { "id": "s1", "label": "...", "kind": "agent" | "tool", "target": "<agentCode or toolName>", "input": {...}, "dependsOn": ["s0", ...] }
Rules:
- 1..${HARD_MAX_STEPS} steps total.
- Use only agents/tools from the provided catalog when one is given.
- IDs are short ("s1", "s2", ...).
- "dependsOn" empty when a step has no dependencies.
- Respond with ONLY the JSON array. No prose.`
    const catalogHint = input.catalog
      ? `\n\nAvailable agents: ${(input.catalog.agents || []).join(', ') || '(none)'}\nAvailable tools: ${(input.catalog.tools || []).join(', ') || '(none)'}`
      : ''
    const user = `Goal: ${input.goal}${catalogHint}`

    let steps: PlanStep[] = []
    let rationale = ''
    try {
      const result = await LLMProviderRegistry.complete(providerId ?? undefined, {
        messages: [{ role: 'system', content: sys }, { role: 'user', content: user }],
        maxTokens: 1500,
        temperature: 0.2,
      })
      const parsed = parsePlanJson(result.content)
      if (Array.isArray(parsed)) {
        steps = parsed.slice(0, HARD_MAX_STEPS).map((s: any, i: number) => ({
          id: typeof s.id === 'string' && s.id ? s.id : `s${i + 1}`,
          label: String(s.label || s.target || `step ${i + 1}`),
          kind: s.kind === 'tool' ? 'tool' : 'agent',
          target: String(s.target || ''),
          input: s.input && typeof s.input === 'object' ? s.input : {},
          dependsOn: Array.isArray(s.dependsOn) ? s.dependsOn.map(String) : [],
          status: 'pending',
        }))
        rationale = String(result.content).slice(0, 1000)
      }
    } catch { /* planner failure → empty plan, caller can retry */ }

    const row: any = await AiPlan.create({
      goal: input.goal,
      rationale,
      subjectModel: input.subjectModel || null,
      subjectId: input.subjectId || null,
      plannerAgentCode: input.plannerAgentCode || null,
      rootRunId: input.rootRunId || null,
      steps,
      stepCount: steps.length,
      completedSteps: 0,
      status: 'draft',
      requireApproval: !!input.requireApproval,
    } as any)
    return row
  }

  /**
   * Execute a plan. Walks steps in dependency-order; resumable
   * because we skip steps already marked success. Updates the plan
   * row as each step completes.
   *
   * `identity` is the run-as identity threaded into every child run.
   * The orchestrator hard-cap on depth still applies to spawn_subagent
   * children inside steps.
   */
  static async execute(
    planId: string,
    identity: ResolvedIdentity,
  ): Promise<{ ok: boolean; completed: number; failed: number; status: string }> {
    const rows: any[] = await AiPlan.findAll({ where: { id: planId }, limit: 1 } as any).catch(() => [])
    const plan: any = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
    if (!plan) return { ok: false, completed: 0, failed: 0, status: 'not_found' }
    if (plan.requireApproval && plan.status === 'draft') {
      return { ok: false, completed: 0, failed: 0, status: 'awaiting_approval' }
    }
    if (plan.status !== 'draft' && plan.status !== 'approved' && plan.status !== 'running') {
      return { ok: false, completed: 0, failed: 0, status: plan.status }
    }

    await AiPlan.update(planId, { status: 'running' } as any).catch(() => {})

    const steps: PlanStep[] = Array.isArray(plan.steps) ? plan.steps : []
    const byId = new Map(steps.map(s => [s.id, s]))
    let completed = steps.filter(s => s.status === 'success').length
    let failed = 0

    // Walk repeatedly until either all steps finish or we make no progress
    // in a pass. Cheaper than a real topological sort for small N.
    for (let pass = 0; pass < HARD_MAX_STEPS; pass++) {
      let progressed = false
      for (const step of steps) {
        if (step.status === 'success' || step.status === 'failed' || step.status === 'skipped') continue
        const deps = step.dependsOn || []
        const depsReady = deps.every(d => byId.get(d)?.status === 'success' || byId.get(d)?.status === 'skipped')
        if (!depsReady) continue

        step.status = 'running'
        let result: RunResult | { ok: boolean; output?: any; error?: string }
        try {
          if (step.kind === 'agent' && step.target) {
            result = await AgentHarness.run(identity, {
              agentCode: step.target,
              triggerType: 'api',
              triggerRef: `plan:${planId}:${step.id}`,
              parentRunId: plan.rootRunId || undefined,
              role: 'plan_step',
              input: step.input || {},
            })
            step.runId = (result as RunResult).runId
            step.output = (result as RunResult).output
            step.status = (result as RunResult).status === 'succeeded' ? 'success' : 'failed'
            if ((result as RunResult).error) step.error = (result as RunResult).error
          } else if (step.kind === 'tool' && step.target) {
            const coreId = '@buildlish/core'
            const core: any = await import(/* @vite-ignore */ coreId)
            const filtered = await SecurityGate.filterTools([{ name: step.target, description: '', inputSchema: {} }], identity)
            if (filtered.length === 0) {
              step.status = 'failed'
              step.error = `tool ${step.target} not allowed for caller identity`
            } else {
              const toolResult = await core.MCPServer.executeTool(step.target, step.input || {})
              step.output = toolResult
              step.status = toolResult?.isError ? 'failed' : 'success'
              if (toolResult?.isError) step.error = typeof toolResult.content?.[0]?.text === 'string' ? toolResult.content[0].text : 'tool error'
            }
          } else {
            step.status = 'failed'
            step.error = 'invalid step: missing kind or target'
          }
        } catch (err: any) {
          step.status = 'failed'
          step.error = err?.message || String(err)
        }

        if (step.status === 'success') completed++
        if (step.status === 'failed') failed++
        progressed = true
        // Persist incrementally so a crash mid-plan leaves the row
        // consistent with what actually ran.
        await AiPlan.update(planId, { steps, completedSteps: completed } as any).catch(() => {})
      }
      if (!progressed) break
    }

    const finalStatus = failed === 0 && completed === steps.length ? 'succeeded' : (failed > 0 ? 'failed' : 'succeeded')
    await AiPlan.update(planId, { status: finalStatus, completedSteps: completed } as any).catch(() => {})
    return { ok: failed === 0, completed, failed, status: finalStatus }
  }
}

function parsePlanJson(text: string): any[] | null {
  if (!text) return null
  const stripped = text.replace(/^```(?:json)?\s*|\s*```$/g, '').trim()
  try {
    const v = JSON.parse(stripped)
    return Array.isArray(v) ? v : null
  } catch { /* try regex extraction */ }
  const match = stripped.match(/\[[\s\S]*\]/)
  if (match) {
    try {
      const v = JSON.parse(match[0])
      return Array.isArray(v) ? v : null
    } catch { return null }
  }
  return null
}
