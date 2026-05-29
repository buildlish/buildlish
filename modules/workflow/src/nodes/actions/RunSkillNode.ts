import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

/**
 * RunSkillNode — invoke a single AiSkill without the full agent loop.
 *
 * Cheaper than RunAgent for classification, extraction, summarization.
 * Goes through SecurityGate the same way AiAgentNode does.
 */
export class RunSkillNode implements IWorkflowNode {
  type = 'run_skill'
  category = 'action' as const
  name = 'Run AI Skill'
  description = 'Invoke a single AI skill (classify, extract, summarize) — cheaper than a full agent run.'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>, context: ExecutionContext): Promise<NodeOutput> {
    const item = input.items[0] || {}
    const skillCode = parameters.skillCode ? String(parameters.skillCode) : null
    if (!skillCode) return { items: [{ error: 'RunSkillNode requires `skillCode`' }] }

    try {
      const aiModuleId = '@buildlish/module-ai'
      const ai: any = await import(/* @vite-ignore */ aiModuleId)

      const claim: any = context.userId
        ? { kind: 'jwt', jwtPayload: { userId: context.userId, tenantId: context.tenantId || undefined } }
        : { kind: 'system' }
      const identity = ai.SecurityGate.resolveIdentity(claim, 'workflow')

      const result = await ai.AgentHarness.run(identity, {
        skillCode,
        triggerType: 'api',
        triggerRef: `workflow:${context.workflowCode || context.workflowId}:${context.executionId}:skill`,
        runAsUserId: context.userId || undefined,
        input: {
          message: parameters.prompt || JSON.stringify(item),
          subjectModel: parameters.subjectModel || item.subjectModel,
          subjectId: parameters.subjectId || item.subjectId,
          record: item,
          inputs: parameters.inputs,
        },
        budget: parameters.budget,
      })

      return {
        items: [{ runId: result.runId, status: result.status, output: result.output, error: result.error }],
        metadata: { aiSkillRunId: result.runId },
      }
    } catch (err: any) {
      return { items: [{ status: 'skipped', reason: 'ai module not available', detail: err?.message || String(err) }] }
    }
  }
}
