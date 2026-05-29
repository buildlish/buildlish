import { LLMProviderRegistry } from './LLMProviderRegistry'
import { SecurityGate, type ResolvedIdentity } from './SecurityGate'
import { SkillRegistry } from './SkillRegistry'
import { MemoryRetriever } from './MemoryRetriever'
import { MemoryStore } from './MemoryStore'
import { SuggestionService } from './SuggestionService'
import { maybeCompact } from './Compaction'
import { AiAgent } from '../models/AiAgent.model'
import { AiRun } from '../models/AiRun.model'
import type { AIToolDefinition, AIMessage, AICompletionResult } from './types'
import type { Block, ToolCallBlock, ToolResultBlock, ApprovalBlock } from '../components/AssistantPanel/protocol'

/**
 * StreamEvent — what AgentHarness.stream() yields.
 *
 * The wire shape matches the AssistantPanel's Mosaic protocol so the
 * gateway can pipe these straight to the SSE/WebSocket transport
 * without re-shaping. Adds two run-lifecycle envelopes the UI uses
 * to draw the progress indicator + final state:
 *
 *   - `run_started` : carries the AiRun id so the UI can deep-link.
 *   - `run_finished`: carries final status + token/cost totals.
 */
export type StreamEvent =
  | { type: 'run_started'; runId: string; agentCode?: string | null }
  | { type: 'block'; block: Block }
  | { type: 'run_finished'; runId: string; status: string; tokensUsed: number; toolCalls: number; error?: string }

/**
 * AgentHarness — the safe envelope around any agent invocation.
 *
 * Workflow (each step lands in AiRun.steps):
 *
 *   1. resolve identity from the caller's claim (P1)
 *   2. open an AiRun row (status=running) — every later step is logged
 *   3. load the agent definition + composed skills
 *   4. ask the MCPServer for tool candidates; filter via SecurityGate (P2)
 *   5. check budget for the projected cost (P4)
 *   6. drive the LLM in a tool-use loop:
 *        a. for each requested tool call → needsApproval? (P3)
 *           - yes → write a pending row, return early; an out-of-band
 *             reply re-enters at step 6 with the approved call
 *           - no  → run the tool, append result
 *        b. cap loop iterations by `budget.maxToolCalls`
 *   7. close the run (status=succeeded/failed/budget_exceeded/denied)
 *   8. increment AiBudget counters (P4)
 *
 * The implementation here is the *bones*. It exposes the public API
 * the rest of the platform calls into; the LLM loop body is a small
 * stub that demonstrates the data flow. Replacing the stub with a
 * real tool-use loop later doesn't change any of the public shapes.
 */

export interface RunOptions {
  agentCode?: string
  skillCode?: string
  /** Optional explicit run-as override (policies use this). The harness
   *  still validates the override against the caller's permissions. */
  runAsUserId?: string
  input?: Record<string, any>
  triggerType: 'api' | 'policy' | 'yahya_message' | 'cron' | 'composer' | 'mcp_tool'
  triggerRef?: string
  policyId?: string
  /** Optional tool whitelist that further narrows what the agent may
   *  use; can never widen the gate's allow-list. */
  toolGrants?: string[]
  budget?: { maxToolCalls?: number; maxTokens?: number; walltimeSeconds?: number }
  providerId?: string
  /** Set by AgentOrchestrator / spawn_subagent so the child run links
   *  back to its parent. Lets the UI render the call tree and
   *  analytics group multi-agent flows. */
  parentRunId?: string
  /** Orchestration role label persisted on the run row
   *  (planner / specialist / merger / subagent). */
  role?: string
}

export interface RunResult {
  runId: string
  status: AiRun['constructor'] extends infer _ ? string : never
  output?: any
  error?: string
}

export class AgentHarness {
  /**
   * Entry point used by routes, policy runner, yahya router, and the
   * composer. The caller is responsible for resolving the identity
   * upstream — the harness re-checks it via SecurityGate.
   */
  static async run(
    identity: ResolvedIdentity,
    options: RunOptions,
  ): Promise<RunResult> {
    const startedAt = new Date()

    // ── 1. Load the agent (when one was specified) ──
    let agent: any = null
    if (options.agentCode) {
      const rows: any[] = await AiAgent.findAll({ where: { code: options.agentCode, isActive: true }, limit: 1 } as any)
      agent = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
      if (!agent) {
        return this.recordFailure(identity, options, startedAt, `Agent "${options.agentCode}" not found or inactive`)
      }
    }

    // ── 2. Honor explicit run-as overrides safely ──
    let runAsUserId = options.runAsUserId ?? identity.userId
    // If the caller asked to run-as someone else, that's an elevation —
    // only allow when the original identity is itself trusted-admin.
    // Without a permission system call in this stub we conservatively
    // reject mismatches; real wiring goes through PermissionManager.
    if (options.runAsUserId && options.runAsUserId !== identity.userId) {
      const isSystem = (identity as any).systemActor === true || identity.reason === 'system-internal call (cron, lifecycle hook)'
      if (!isSystem) {
        return this.recordFailure(identity, options, startedAt, 'run-as elevation denied')
      }
      runAsUserId = options.runAsUserId
    }

    // ── 3. Open the run row up front so failures still get audited ──
    let runRow: any = null
    try {
      runRow = await AiRun.create({
        agentCode: options.agentCode || null,
        skillCode: options.skillCode || null,
        triggerType: options.triggerType,
        triggerRef: options.triggerRef || null,
        policyId: options.policyId || null,
        parentRunId: options.parentRunId || null,
        role: options.role || null,
        runAsUserId: runAsUserId || null,
        input: options.input || null,
        steps: [],
        status: 'running',
        startedAt,
      })
    } catch (err: any) {
      // If we can't even open the audit row, refuse to run.
      return { runId: '', status: 'failed', error: `Could not open AiRun: ${err?.message || err}` }
    }

    // ── 4. Budget pre-check ──
    const budgetCheck = await SecurityGate.checkBudget({ runs: 1 })
    if (!budgetCheck.allowed) {
      await this.closeRun(runRow.id, 'budget_exceeded', startedAt, budgetCheck.reason)
      return { runId: runRow.id, status: 'budget_exceeded', error: budgetCheck.reason }
    }

    // ── 5. Filter the candidate tool set ──
    let tools: AIToolDefinition[] = []
    try {
      const core: any = await import('@buildlish/core')
      const mcp = core?.MCPServer
      if (mcp) tools = mcp.listTools()
    } catch { /* MCP unavailable in this context — skill-only runs are fine */ }

    const filtered = await SecurityGate.filterTools(tools, identity)
    // Narrow further by agent definition + per-run grants.
    const agentTools = Array.isArray(agent?.skills) ? agent.skills : null
    const callerGrants = options.toolGrants
    const reachable = filtered.filter(t => {
      if (callerGrants && !callerGrants.includes(t.name)) return false
      if (agentTools && agentTools.length > 0) {
        // Agent.skills lists skill codes, not tool names; the narrowing
        // happens skill-side. Tools that aren't part of any allowed
        // skill stay reachable for the direct-LLM path.
        return true
      }
      return true
    })

    // ── 6. Drive the LLM loop ──
    let output: any = null
    let toolCalls = 0
    let tokensUsed = 0
    const steps: any[] = []
    try {
      const domainPrompt = agent?.sourceModule ? SkillRegistry.getDomainPrompt(agent.sourceModule) : undefined
      const sysParts: string[] = []
      if (domainPrompt) sysParts.push(domainPrompt)
      if (agent?.persona) sysParts.push(agent.persona)

      // Letta-style core memory — the agent's always-present "what I
      // currently believe" block. Stored as AiMemory(kind='core',
      // scope='agent', agentCode=agent.code). Edited by the agent
      // itself via core_memory_append / core_memory_replace MCP tools.
      // Token-bounded by convention (skill authors keep these short).
      if (agent?.code) {
        try {
          const coreRows: any[] = await MemoryStore.search(
            { agentCode: agent.code },
            { agentCode: agent.code, kinds: ['core'], limit: 1 },
          )
          const core = Array.isArray(coreRows) && coreRows.length > 0 ? coreRows[0] : null
          if (core?.text) sysParts.push(`# Core memory (you maintain this yourself via core_memory_* tools)\n${core.text}`)
        } catch { /* core memory is optional */ }
      }

      // Memory retrieval — pull subject-anchored + topical memories
      // visible to the resolved identity, render into a system section.
      // Best-effort: failures here never block the run, they just mean
      // the LLM doesn't get memory context for this invocation.
      const subjects: Array<{ model: string; id: string }> = []
      const inputObj: any = options.input || {}
      if (inputObj.subjectModel && inputObj.subjectId) {
        subjects.push({ model: inputObj.subjectModel, id: inputObj.subjectId })
      }
      // When the trigger was a model event (policy fire), the model name
      // is encoded on the policy; default to "use the triggerRef as a
      // subject anchor" so memories about that record surface.
      if (options.policyId && options.triggerRef && !subjects.length) {
        // We don't know the subject model here without re-reading the
        // policy; the input usually carries it as `record`.
        if (inputObj.record?.id) {
          subjects.push({ model: inputObj.subjectModel || 'record', id: inputObj.record.id })
        }
      }
      try {
        const memQuery = typeof inputObj.message === 'string' ? inputObj.message : undefined
        const { rendered, rows: memRows } = await MemoryRetriever.retrieve({
          userId: runAsUserId,
          agentCode: agent?.code,
        }, {
          query: memQuery,
          agentCode: agent?.code,
          subjects,
        })
        if (rendered) sysParts.push(rendered)
        if (memRows.length > 0) {
          steps.push({ at: new Date().toISOString(), kind: 'memory', count: memRows.length })
        }
      } catch { /* retrieval is best-effort */ }

      const messages: AIMessage[] = []
      if (sysParts.length > 0) messages.push({ role: 'system', content: sysParts.join('\n\n') })
      messages.push({ role: 'user', content: JSON.stringify(options.input || {}) })

      // Loop bound: budget cap OR caller cap OR hard ceiling.
      const maxIterations = Math.min(
        options.budget?.maxToolCalls ?? 10,
        agent?.defaultBudget?.maxToolCalls ?? 10,
        20,
      )

      let result: AICompletionResult | null = null
      for (let i = 0; i < maxIterations; i++) {
        // Auto-compact when the conversation crosses ~80% of the
        // model's context budget. Keeps long tool-use loops from
        // overflowing without the agent having to think about it.
        const compaction = await maybeCompact(messages)
        if (compaction.compacted) {
          messages.length = 0
          messages.push(...compaction.messages)
          steps.push({ at: new Date().toISOString(), kind: 'compaction', summarisedCount: compaction.summarisedCount })
        }
        result = await LLMProviderRegistry.complete(
          options.providerId || agent?.providerId,
          { messages, tools: reachable, attribution: { userId: runAsUserId || undefined, runId: runRow.id } },
        )
        tokensUsed += result.tokensUsed.total || 0
        steps.push({ at: new Date().toISOString(), kind: 'llm', tokensIn: result.tokensUsed.input, tokensOut: result.tokensUsed.output })

        if (!result.toolCalls || result.toolCalls.length === 0) {
          output = result.content
          break
        }

        // Execute each tool call sequentially through the gate.
        for (const call of result.toolCalls) {
          const descriptor = (reachable.find(t => t.name === call.name) as any) || {}
          const needsApproval = await SecurityGate.needsApproval(call.name, identity, descriptor)
          if (needsApproval) {
            steps.push({ at: new Date().toISOString(), kind: 'gate', tool: call.name, ok: false, reason: 'approval pending' })
            await this.closeRun(runRow.id, 'pending_approval', startedAt, 'awaiting human approval', { steps, tokensUsed, toolCalls })
            return { runId: runRow.id, status: 'pending_approval' }
          }
          let toolResult: any
          let ok = true
          try {
            const core: any = await import('@buildlish/core')
            toolResult = await core.MCPServer.executeTool(call.name, call.input || {})
            ok = !toolResult?.isError
          } catch (err: any) {
            ok = false
            toolResult = { content: [{ type: 'text', text: err?.message || String(err) }], isError: true }
          }
          steps.push({ at: new Date().toISOString(), kind: 'tool', tool: call.name, ok })
          toolCalls++
          messages.push({ role: 'assistant', content: '', toolUses: [{ id: call.id, name: call.name, input: call.input }] })
          messages.push({
            role: 'tool',
            content: typeof toolResult?.content?.[0]?.text === 'string' ? toolResult.content[0].text : JSON.stringify(toolResult || {}),
            toolCallId: call.id,
            toolName: call.name,
          })
        }
      }
    } catch (err: any) {
      await this.closeRun(runRow.id, 'failed', startedAt, err?.message || String(err), { steps, tokensUsed, toolCalls })
      return { runId: runRow.id, status: 'failed', error: err?.message || String(err) }
    }

    await this.closeRun(runRow.id, 'succeeded', startedAt, undefined, { steps, tokensUsed, toolCalls, output })
    await SecurityGate.incrementBudget({ runs: 1, tokens: tokensUsed, toolCalls })

    // Write an episode memory so future runs can refer back to this one.
    // Skipped when there's nothing useful to remember (no output or
    // no subject anchor).
    try {
      const inputObj: any = options.input || {}
      const subjectModel = inputObj.subjectModel || (inputObj.record && (options.policyId ? inputObj.subjectModel : null))
      const subjectId = inputObj.subjectId || inputObj.record?.id
      let summary: string
      if (typeof output === 'string') {
        summary = output.slice(0, 500)
      } else {
        try { summary = JSON.stringify(output ?? '').slice(0, 500) } catch { summary = '' }
      }
      if (summary && summary.length > 0) {
        await MemoryStore.write({
          kind: 'episode',
          text: `Agent "${options.agentCode || options.skillCode || 'anonymous'}" run on ${new Date().toISOString().slice(0, 10)}: ${summary}`,
          subjectModel: subjectModel || undefined,
          subjectId: subjectId || undefined,
          scope: 'agent',
          agentCode: options.agentCode,
          confidence: 0.7,
          source: 'agent_harness',
          sourceRef: runRow.id,
        })
      }
    } catch { /* episode write is best-effort */ }

    return { runId: runRow.id, status: 'succeeded', output }
  }

  /**
   * Streaming run — async generator yielding Mosaic protocol blocks.
   *
   * Wire shape matches what the AssistantPanel UI expects, so the
   * gateway can pipe events straight through SSE/WebSocket without
   * re-shaping. Every yielded block goes through the same security
   * gate as `run()`:
   *
   *   - identity-filtered tool catalog (P2)
   *   - per-tool approval gate (P3) — yields ApprovalBlock + pauses
   *     instead of executing
   *   - budget pre-check (P4)
   *   - full AiRun audit row (P5)
   *
   * Behaviour mirrors `run()` for everything that's stateful (run
   * row, memory retrieval, budget). The difference is the *shape* of
   * what comes out: text deltas arrive as `block:{type:'text',pending}`,
   * tool calls as `block:{type:'tool_call'}` paired with
   * `block:{type:'tool_result'}` once executed, approval gates as
   * `block:{type:'approval'}`, errors as `block:{type:'error'}`.
   */
  static async *stream(
    identity: ResolvedIdentity,
    options: RunOptions,
  ): AsyncGenerator<StreamEvent> {
    const startedAt = new Date()

    // Resolve agent, identity override, open AiRun — same as run().
    let agent: any = null
    if (options.agentCode) {
      const rows: any[] = await AiAgent.findAll({ where: { code: options.agentCode, isActive: true }, limit: 1 } as any)
      agent = Array.isArray(rows) && rows.length > 0 ? rows[0] : null
      if (!agent) {
        yield { type: 'run_finished', runId: '', status: 'denied', tokensUsed: 0, toolCalls: 0, error: `Agent "${options.agentCode}" not found or inactive` }
        return
      }
    }
    let runAsUserId = options.runAsUserId ?? identity.userId
    if (options.runAsUserId && options.runAsUserId !== identity.userId) {
      const isSystem = (identity as any).systemActor === true || identity.reason === 'system-internal call (cron, lifecycle hook)'
      if (!isSystem) {
        yield { type: 'run_finished', runId: '', status: 'denied', tokensUsed: 0, toolCalls: 0, error: 'run-as elevation denied' }
        return
      }
      runAsUserId = options.runAsUserId
    }

    let runRow: any = null
    try {
      runRow = await AiRun.create({
        agentCode: options.agentCode || null,
        skillCode: options.skillCode || null,
        triggerType: options.triggerType,
        triggerRef: options.triggerRef || null,
        policyId: options.policyId || null,
        parentRunId: options.parentRunId || null,
        role: options.role || null,
        runAsUserId: runAsUserId || null,
        input: options.input || null,
        steps: [],
        status: 'running',
        startedAt,
      })
    } catch (err: any) {
      yield { type: 'run_finished', runId: '', status: 'failed', tokensUsed: 0, toolCalls: 0, error: `Could not open AiRun: ${err?.message || err}` }
      return
    }
    yield { type: 'run_started', runId: runRow.id, agentCode: options.agentCode || null }

    // Budget pre-check.
    const budgetCheck = await SecurityGate.checkBudget({ runs: 1 })
    if (!budgetCheck.allowed) {
      await this.closeRun(runRow.id, 'budget_exceeded', startedAt, budgetCheck.reason)
      yield { type: 'block', block: { type: 'error', message: `budget exceeded: ${budgetCheck.reason}` } }
      yield { type: 'run_finished', runId: runRow.id, status: 'budget_exceeded', tokensUsed: 0, toolCalls: 0, error: budgetCheck.reason }
      return
    }

    // Tools + memory.
    let tools: AIToolDefinition[] = []
    try {
      const core: any = await import('@buildlish/core')
      if (core?.MCPServer) tools = core.MCPServer.listTools()
    } catch { /* MCP unavailable */ }
    const reachable = await SecurityGate.filterTools(tools, identity)

    const domainPrompt = agent?.sourceModule ? SkillRegistry.getDomainPrompt(agent.sourceModule) : undefined
    const sysParts: string[] = []
    if (domainPrompt) sysParts.push(domainPrompt)
    if (agent?.persona) sysParts.push(agent.persona)
    if (agent?.code) {
      try {
        const coreMem: any[] = await MemoryStore.search({ agentCode: agent.code }, { agentCode: agent.code, kinds: ['core'], limit: 1 })
        const core = Array.isArray(coreMem) && coreMem.length > 0 ? coreMem[0] : null
        if (core?.text) sysParts.push(`# Core memory (you maintain this yourself via core_memory_* tools)\n${core.text}`)
      } catch { /* optional */ }
    }
    const inputObj: any = options.input || {}
    try {
      const memQuery = typeof inputObj.message === 'string' ? inputObj.message : undefined
      const subjects: Array<{ model: string; id: string }> = []
      if (inputObj.subjectModel && inputObj.subjectId) subjects.push({ model: inputObj.subjectModel, id: inputObj.subjectId })
      const { rendered } = await MemoryRetriever.retrieve({ userId: runAsUserId, agentCode: agent?.code }, { query: memQuery, agentCode: agent?.code, subjects })
      if (rendered) sysParts.push(rendered)
    } catch { /* best-effort */ }

    const messages: AIMessage[] = []
    if (sysParts.length > 0) messages.push({ role: 'system', content: sysParts.join('\n\n') })
    messages.push({ role: 'user', content: typeof inputObj.message === 'string' ? inputObj.message : JSON.stringify(inputObj) })

    const maxIterations = Math.min(options.budget?.maxToolCalls ?? 10, agent?.defaultBudget?.maxToolCalls ?? 10, 20)
    let tokensUsed = 0
    let toolCalls = 0
    const steps: any[] = []

    try {
      for (let i = 0; i < maxIterations; i++) {
        // Per-iteration: stream the LLM, accumulate text + tool calls.
        const providerId: string | undefined = options.providerId || agent?.providerId
        const partialText: string[] = []
        const pendingCalls: Array<{ id: string; name: string; input: any }> = []

        // Same auto-compaction guard the synchronous path uses.
        const compaction = await maybeCompact(messages)
        if (compaction.compacted) {
          messages.length = 0
          messages.push(...compaction.messages)
          steps.push({ at: new Date().toISOString(), kind: 'compaction', summarisedCount: compaction.summarisedCount })
        }

        for await (const chunk of LLMProviderRegistry.stream(providerId, {
          messages,
          tools: reachable,
          attribution: { userId: runAsUserId || undefined, runId: runRow.id },
        })) {
          if (chunk.type === 'text' && chunk.content) {
            partialText.push(chunk.content)
            yield { type: 'block', block: { type: 'text', text: chunk.content, pending: true } }
          } else if (chunk.type === 'tool_use_start' && chunk.toolCallId && chunk.toolName) {
            pendingCalls.push({ id: chunk.toolCallId, name: chunk.toolName, input: {} })
          } else if (chunk.type === 'tool_use_input' && chunk.toolInput) {
            // Accumulate partial JSON; final parse happens at tool_use_end.
            const last = pendingCalls[pendingCalls.length - 1]
            if (last) {
              const raw = (last.input as any).__raw || ''
              ;(last.input as any).__raw = raw + chunk.toolInput
            }
          } else if (chunk.type === 'tool_use_end') {
            const last = pendingCalls[pendingCalls.length - 1]
            if (last) {
              try { last.input = JSON.parse((last.input as any).__raw || '{}') }
              catch { last.input = {} }
            }
          } else if (chunk.type === 'message_done' && chunk.tokensUsed) {
            tokensUsed += chunk.tokensUsed.total || 0
            steps.push({ at: new Date().toISOString(), kind: 'llm', tokensIn: chunk.tokensUsed.input, tokensOut: chunk.tokensUsed.output })
          } else if (chunk.type === 'error' && chunk.error) {
            yield { type: 'block', block: { type: 'error', message: chunk.error } }
            await this.closeRun(runRow.id, 'failed', startedAt, chunk.error, { steps, tokensUsed, toolCalls })
            yield { type: 'run_finished', runId: runRow.id, status: 'failed', tokensUsed, toolCalls, error: chunk.error }
            return
          }
        }

        // No tool calls → final assistant text turn, we're done.
        if (pendingCalls.length === 0) {
          break
        }

        // Execute each tool call through the security gate.
        for (const call of pendingCalls) {
          const descriptor = (reachable.find(t => t.name === call.name) as any) || {}
          const needsApproval = await SecurityGate.needsApproval(call.name, identity, descriptor)
          if (needsApproval) {
            const approvalBlock: ApprovalBlock = {
              type: 'approval',
              id: call.id,
              title: `Approval required: ${call.name}`,
              body: `The agent wants to call \`${call.name}\` with: ${JSON.stringify(call.input).slice(0, 200)}`,
              tool: call.name,
              args: call.input as Record<string, unknown>,
              severity: 'warning',
              status: 'pending',
            }
            yield { type: 'block', block: approvalBlock }
            steps.push({ at: new Date().toISOString(), kind: 'gate', tool: call.name, ok: false, reason: 'approval pending' })
            await this.closeRun(runRow.id, 'pending_approval', startedAt, 'awaiting human approval', { steps, tokensUsed, toolCalls })
            yield { type: 'run_finished', runId: runRow.id, status: 'pending_approval', tokensUsed, toolCalls }
            return
          }

          const callBlock: ToolCallBlock = { type: 'tool_call', id: call.id, tool: call.name, args: call.input as Record<string, unknown> }
          yield { type: 'block', block: callBlock }

          const callStart = Date.now()
          let ok = true
          let toolResult: any
          try {
            const core: any = await import('@buildlish/core')
            toolResult = await core.MCPServer.executeTool(call.name, call.input || {})
            ok = !toolResult?.isError
          } catch (err: any) {
            ok = false
            toolResult = { content: [{ type: 'text', text: err?.message || String(err) }], isError: true }
          }
          const resultText: string = typeof toolResult?.content?.[0]?.text === 'string' ? toolResult.content[0].text : JSON.stringify(toolResult || {})
          toolCalls++
          steps.push({ at: new Date().toISOString(), kind: 'tool', tool: call.name, ok, ms: Date.now() - callStart })

          const resultBlock: ToolResultBlock = { type: 'tool_result', callId: call.id, ok, summary: resultText.slice(0, 400), data: toolResult }
          yield { type: 'block', block: resultBlock }

          messages.push({ role: 'assistant', content: partialText.join(''), toolUses: [{ id: call.id, name: call.name, input: call.input }] })
          messages.push({ role: 'tool', content: resultText, toolCallId: call.id, toolName: call.name })
        }
      }
    } catch (err: any) {
      const msg = err?.message || String(err)
      yield { type: 'block', block: { type: 'error', message: msg } }
      await this.closeRun(runRow.id, 'failed', startedAt, msg, { steps, tokensUsed, toolCalls })
      yield { type: 'run_finished', runId: runRow.id, status: 'failed', tokensUsed, toolCalls, error: msg }
      return
    }

    await this.closeRun(runRow.id, 'succeeded', startedAt, undefined, { steps, tokensUsed, toolCalls })
    await SecurityGate.incrementBudget({ runs: 1, tokens: tokensUsed, toolCalls })
    yield { type: 'run_finished', runId: runRow.id, status: 'succeeded', tokensUsed, toolCalls }
  }

  /**
   * Rima-style "propose, don't execute" path.
   *
   * Wraps SuggestionService.suggest() with the same identity + audit
   * shape `run()` has, so callers (policies in mode='suggest',
   * workflow nodes that want a review queue, the composer UI) can
   * stop short of actually mutating a record. The human verdict
   * later either applies the proposal or rejects it; either way a
   * preference memory lands, and the next agent run on a similar
   * subject sees what the team chose.
   *
   * Works across every Buildlish model because the suggestion is
   * subject-anchored. `subjectModel` + `subjectId` are required —
   * suggestions without an anchor wouldn't be retrievable in the
   * queue UI or contribute to memory.
   */
  static async suggest(
    identity: ResolvedIdentity,
    options: RunOptions & {
      subjectModel: string
      subjectId: string
      kind: 'categorize' | 'set_fields' | 'extract' | 'summarize' | 'suggest_action' | 'route' | 'classify' | 'link' | 'other'
      proposal: Record<string, any>
      explanation?: string
      confidence?: number
      autoApplyAbove?: number
    },
  ): Promise<{ suggestionId: string | null; status: string; runId?: string }> {
    // The harness opens a thin AiRun for provenance so the suggestion
    // links back to a real audit row, but doesn't drive a full LLM
    // loop. Useful when the *caller* already did the reasoning (a
    // skill or a workflow node) and just wants the verdict gate.
    const startedAt = new Date()
    let runId: string | undefined
    try {
      const row: any = await AiRun.create({
        agentCode: options.agentCode || null,
        skillCode: options.skillCode || null,
        triggerType: options.triggerType,
        triggerRef: options.triggerRef || null,
        policyId: options.policyId || null,
        parentRunId: options.parentRunId || null,
        role: options.role || null,
        runAsUserId: options.runAsUserId ?? identity.userId ?? null,
        input: options.input || null,
        status: 'succeeded',
        startedAt,
        finishedAt: new Date(),
        walltimeMs: 0,
      })
      runId = row?.id
    } catch { /* run-row failure shouldn't block the suggestion */ }

    try {
      const row: any = await SuggestionService.suggest({
        subjectModel: options.subjectModel,
        subjectId: options.subjectId,
        kind: options.kind,
        proposal: options.proposal,
        explanation: options.explanation,
        confidence: options.confidence,
        runId,
        agentCode: options.agentCode,
        skillCode: options.skillCode,
        autoApplyAbove: options.autoApplyAbove,
      })
      return { suggestionId: row?.id || null, status: row?.status || 'pending', runId }
    } catch (e: any) {
      return { suggestionId: null, status: 'failed', runId }
    }
  }

  // ── helpers ──

  private static async closeRun(
    runId: string,
    status: string,
    startedAt: Date,
    failureReason?: string,
    extra?: { steps?: any[]; tokensUsed?: number; toolCalls?: number; output?: any },
  ): Promise<void> {
    const now = new Date()
    try {
      await AiRun.update(runId, {
        status,
        failureReason: failureReason || null,
        finishedAt: now,
        walltimeMs: now.getTime() - startedAt.getTime(),
        tokensUsed: extra?.tokensUsed ?? 0,
        toolCallsMade: extra?.toolCalls ?? 0,
        steps: extra?.steps ?? [],
        output: extra?.output ?? null,
      } as any)
    } catch { /* swallow — best-effort accounting */ }
  }

  private static async recordFailure(
    identity: ResolvedIdentity,
    options: RunOptions,
    startedAt: Date,
    reason: string,
  ): Promise<RunResult> {
    try {
      const row: any = await AiRun.create({
        agentCode: options.agentCode || null,
        skillCode: options.skillCode || null,
        triggerType: options.triggerType,
        triggerRef: options.triggerRef || null,
        policyId: options.policyId || null,
        parentRunId: options.parentRunId || null,
        role: options.role || null,
        runAsUserId: identity.userId || null,
        input: options.input || null,
        status: 'denied',
        failureReason: reason,
        startedAt,
        finishedAt: new Date(),
        walltimeMs: Date.now() - startedAt.getTime(),
      })
      return { runId: row.id, status: 'denied', error: reason }
    } catch {
      return { runId: '', status: 'denied', error: reason }
    }
  }
}
