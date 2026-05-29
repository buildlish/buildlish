import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

/**
 * MemorySaveNode — persist a fact, insight, or document chunk to the
 * ai-module memory store from inside a workflow.
 *
 * Use this when a workflow has computed a piece of knowledge that
 * later agent runs (or other workflows) should be able to recall:
 * "ACME's billing contact is X", "this invoice was approved on date Y",
 * a chunk from an uploaded PDF, etc.
 *
 * The memory inherits the workflow's identity for scope decisions —
 * `userId` and `tenantId` from ExecutionContext — so a workflow run
 * as user A can't accidentally write a memory other users can see
 * unless `scope` is explicitly widened to 'tenant'.
 *
 * Wikilinks (`[[memory:...]]`, `[[record:table/id]]`, `#tag`) inside
 * the saved text are picked up by `MemoryStore.write` automatically;
 * the resulting graph edges show up in the memory graph viewer.
 */
export class MemorySaveNode implements IWorkflowNode {
  type = 'memory_save'
  category = 'action' as const
  name = 'Save Memory'
  description = 'Save a fact/insight to the AI memory store. Wikilinks in text auto-build graph edges.'
  inputs = 1
  outputs = 1

  async execute(
    input: NodeInput,
    parameters: Record<string, any>,
    context: ExecutionContext,
  ): Promise<NodeOutput> {
    const item = input.items[0] || {}
    const text = String(parameters.text ?? item.text ?? '')
    if (!text) return { items: [{ error: 'memory_save requires non-empty `text`' }] }

    try {
      const aiModuleId = '@buildlish/module-ai'
      const ai: any = await import(/* @vite-ignore */ aiModuleId)
      const row = await ai.MemoryStore.write({
        kind: parameters.kind || 'fact',
        text,
        subjectModel: parameters.subjectModel || item.subjectModel || undefined,
        subjectId: parameters.subjectId || item.subjectId || undefined,
        scope: parameters.scope || (context.userId ? 'user' : 'tenant'),
        userId: parameters.scope === 'user' ? (parameters.userId || context.userId || undefined) : undefined,
        teamId: parameters.teamId,
        agentCode: parameters.agentCode,
        confidence: typeof parameters.confidence === 'number' ? parameters.confidence : 0.7,
        source: `workflow:${context.workflowCode || context.workflowId}`,
        sourceRef: context.executionId,
      })
      return { items: [{ memoryId: row?.id, status: 'saved' }] }
    } catch (err: any) {
      return { items: [{ status: 'skipped', reason: 'ai module not available', detail: err?.message || String(err) }] }
    }
  }
}
