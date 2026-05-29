import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

/**
 * AiAgentNode — invoke a Buildlish agent from a workflow.
 *
 * Routes through `@buildlish/module-ai`'s `AgentHarness`, which means
 * the workflow step inherits everything the harness enforces:
 *
 *   - Identity resolution via SecurityGate (uses the executing
 *     workflow's `userId` so tools run with that user's grants — no
 *     implicit elevation just because the call came from a workflow).
 *   - Tool allow-list filtering before the LLM ever sees a tool list.
 *   - Memory retrieval (subject-anchored + topical + agent-scoped)
 *     prepended to the system prompt automatically.
 *   - Per-call budget caps + tenant budget accounting.
 *   - Episode memory written on success so later runs / workflow
 *     steps can refer back to "what did the agent decide last time?"
 *   - Full AiRun audit row with step trace.
 *
 * Falls back gracefully when the ai module isn't loaded — the
 * workflow doesn't break in installs that haven't enabled AI yet.
 *
 * Parameters:
 *   - agentCode: which AiAgent to invoke (preferred path)
 *   - prompt:    free-text input passed to the agent
 *   - subjectModel / subjectId: record this run is about — drives
 *     memory retrieval and the trigger reference
 *   - budget:    { maxToolCalls?, maxTokens?, walltimeSeconds? }
 */
export class AiAgentNode implements IWorkflowNode {
  type = 'ai_agent'
  category = 'action' as const
  name = 'AI Agent'
  description = 'Run a Buildlish AI agent with security gating, memory retrieval, and audit. Identity = workflow executor.'
  inputs = 1
  outputs = 1

  async execute(
    input: NodeInput,
    parameters: Record<string, any>,
    context: ExecutionContext,
  ): Promise<NodeOutput> {
    const item = input.items[0] || {}
    const agentCode = parameters.agentCode ? String(parameters.agentCode) : null
    const prompt = parameters.prompt ? String(parameters.prompt) : ''
    const subjectModel = parameters.subjectModel ? String(parameters.subjectModel) : item.subjectModel
    const subjectId = parameters.subjectId ? String(parameters.subjectId) : item.subjectId
    const budget = parameters.budget && typeof parameters.budget === 'object' ? parameters.budget : undefined

    if (!agentCode && !prompt) {
      return { items: [{ error: 'AiAgentNode requires `agentCode` or `prompt`' }] }
    }

    try {
      // Lazy-load via a variable specifier so TS doesn't treat ai as a
      // hard dependency. Workflow module installs that don't have ai
      // enabled fall through to the catch below and degrade cleanly.
      const aiModuleId = '@buildlish/module-ai'
      const ai: any = await import(/* @vite-ignore */ aiModuleId)

      const claim: any = context.userId
        ? { kind: 'jwt', jwtPayload: { userId: context.userId, tenantId: context.tenantId || undefined } }
        : { kind: 'system' }
      const identity = ai.SecurityGate.resolveIdentity(claim, 'workflow')

      const result = await ai.AgentHarness.run(identity, {
        agentCode: agentCode || undefined,
        triggerType: 'api',
        triggerRef: `workflow:${context.workflowCode || context.workflowId}:${context.executionId}`,
        runAsUserId: context.userId || undefined,
        input: {
          message: prompt || JSON.stringify(item),
          subjectModel: subjectModel || undefined,
          subjectId: subjectId || undefined,
          record: item,
        },
        budget,
      })

      return {
        items: [{
          runId: result.runId,
          status: result.status,
          output: result.output,
          error: result.error,
        }],
        metadata: { aiRunId: result.runId, aiStatus: result.status },
      }
    } catch (err: any) {
      // The ai module probably isn't loaded — fall back so the rest of
      // the workflow can continue without surprise crashes.
      return {
        items: [{
          status: 'skipped',
          reason: 'ai module not available',
          detail: err?.message || String(err),
          inputData: item,
        }],
      }
    }
  }
}
