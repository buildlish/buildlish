import { ModelRegistry } from '@buildlish/core'
import { evaluateBool, type ExprContext } from '../../ExpressionEngineV2'
import { AuditLogger } from '../../AuditLogger'
import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

function resolveModelByNameOrTable(name: string): any | null {
  const r = ModelRegistry as any
  if (typeof r.get === 'function') {
    const direct = r.get(name) || r.get(name.toLowerCase())
    if (direct) return direct
  }
  if (typeof r.getAll === 'function') {
    const all = r.getAll()
    const iter = all instanceof Map ? all.values() : all
    for (const m of iter) if (m?.name === name) return m
  }
  return null
}

/**
 * TransitionStateNode — moves the bound record to a target state.
 *
 * Steps:
 *  1. Load record via ModelRegistry → ModelClass.findById
 *  2. Verify the model's `static workflow.transitions` allows from → to
 *  3. Evaluate `transition.guard` expression (if any) against ExprContext
 *  4. Apply the update
 *  5. Audit-log the transition + chatter post
 *
 * Parameters:
 *   model           — class name (e.g. "Invoice")
 *   recordIdFrom    — "trigger.id" path, or fixed UUID
 *   field           — state field (default: workflow.field)
 *   to              — target state
 *   reason          — operator comment
 *   guard           — optional inline guard expression (overrides transition.guard)
 *   bypassGuards    — superuser override (audited as override_applied)
 */
export class TransitionStateNode implements IWorkflowNode {
  type = 'transition_state'
  category = 'action' as const
  name = 'Transition State'
  description = 'Move a record to a new state, enforcing the model\'s declared transitions and guards.'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>, context: ExecutionContext): Promise<NodeOutput> {
    const item = input.items[0] || {}
    const modelName = parameters.model
    if (!modelName) throw new Error('TransitionStateNode: `model` parameter is required')

    const ModelClass: any = resolveModelByNameOrTable(modelName)
    if (!ModelClass) throw new Error(`TransitionStateNode: unknown model "${modelName}"`)

    const recordId = parameters.recordIdFrom || item.id || item.recordId
    if (!recordId) throw new Error('TransitionStateNode: no record id resolved')

    const record = await ModelClass.findById(recordId)
    if (!record) throw new Error(`TransitionStateNode: record ${recordId} not found`)

    // Determine state field
    const wfDef = ModelClass.workflow as any
    const field = parameters.field || wfDef?.field || 'status'
    const fromState = record[field]
    const toState = parameters.to
    if (!toState) throw new Error('TransitionStateNode: `to` parameter is required')

    // Find transition
    const transitions: any[] = wfDef?.transitions || []
    const matching = transitions.find(t => {
      const from = Array.isArray(t.from) ? t.from : [t.from]
      return from.includes(fromState) && t.to === toState
    })

    const ctx: ExprContext = {
      record,
      old_record: record,
      user: context.userId ? { id: context.userId } : null,
      now: new Date().toISOString(),
      nodes: Object.fromEntries(context.nodeOutputs),
      trigger: context.triggerData,
    }

    if (!matching && !parameters.bypassGuards) {
      throw new Error(`Illegal transition: ${fromState} → ${toState}`)
    }

    const guardExpr = parameters.guard || matching?.guard
    if (guardExpr && !parameters.bypassGuards) {
      const ok = evaluateBool(String(guardExpr), ctx)
      if (!ok) throw new Error(`Guard failed for transition ${fromState} → ${toState}`)
    }

    // Apply update
    await ModelClass.update(recordId, { [field]: toState })

    // Run optional onTransition method if model declares it
    const hookName = wfDef?.onTransition
    if (hookName && typeof ModelClass[hookName] === 'function') {
      try {
        await ModelClass[hookName](recordId, { from: fromState, to: toState, by: context.userId })
      } catch (err: any) {
        // Hook failure does NOT roll back state — but it is audited
        await AuditLogger.log({
          eventType: 'node_failed',
          subjectModel: modelName,
          subjectId: recordId,
          executionId: context.executionId,
          workflowCode: context.workflowCode || undefined,
          nodeId: parameters.__nodeId,
          payload: { hook: hookName, error: err?.message },
        })
      }
    }

    await AuditLogger.log({
      eventType: parameters.bypassGuards ? 'override_applied' : 'state_transition',
      subjectModel: modelName,
      subjectId: recordId,
      executionId: context.executionId,
      workflowCode: context.workflowCode || undefined,
      nodeId: parameters.__nodeId,
      actorUserId: context.userId || null,
      fromState,
      toState,
      payload: { reason: parameters.reason, bypassed: !!parameters.bypassGuards },
      chatter: {
        body: `[Workflow] Status changed: **${fromState}** → **${toState}**${parameters.reason ? `\nReason: ${parameters.reason}` : ''}`,
        subject: 'State transition',
      },
    })

    return {
      items: [{ id: recordId, [field]: toState, previousState: fromState }],
      metadata: { transitioned: true, fromState, toState },
    }
  }
}
