import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

/**
 * MemorySearchNode — recall relevant memories inside a workflow.
 *
 * Goes through `MemoryRetriever.retrieve()` so the result is filtered
 * by the executing user's scope (same enforcement path the agent
 * harness uses). Useful for "look up what we know about this customer
 * before sending the email" or "find prior decisions on this case."
 *
 * Output items shape: { rendered, rows } — `rendered` is the
 * Markdown block ready to splice into a downstream prompt; `rows` is
 * the raw memory records for branching/filtering logic.
 */
export class MemorySearchNode implements IWorkflowNode {
  type = 'memory_search'
  category = 'action' as const
  name = 'Search Memory'
  description = 'Retrieve relevant memories from the AI memory store (scope-filtered to the workflow executor).'
  inputs = 1
  outputs = 1

  async execute(
    input: NodeInput,
    parameters: Record<string, any>,
    context: ExecutionContext,
  ): Promise<NodeOutput> {
    const item = input.items[0] || {}
    const query = parameters.query ? String(parameters.query) : (item.query ?? item.message ?? null)
    const subjectModel = parameters.subjectModel || item.subjectModel
    const subjectId = parameters.subjectId || item.subjectId

    try {
      const aiModuleId = '@buildlish/module-ai'
      const ai: any = await import(/* @vite-ignore */ aiModuleId)
      const result = await ai.MemoryRetriever.retrieve(
        { userId: context.userId, agentCode: parameters.agentCode },
        {
          query: query || undefined,
          agentCode: parameters.agentCode,
          subjects: subjectModel && subjectId ? [{ model: subjectModel, id: subjectId }] : undefined,
          topicalLimit: typeof parameters.limit === 'number' ? parameters.limit : 10,
        },
      )
      return { items: [{ rendered: result.rendered, rows: result.rows, count: result.rows.length }] }
    } catch (err: any) {
      return { items: [{ status: 'skipped', reason: 'ai module not available', detail: err?.message || String(err) }] }
    }
  }
}
