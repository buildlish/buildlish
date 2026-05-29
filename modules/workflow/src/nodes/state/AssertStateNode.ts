import { ModelRegistry } from '@buildlish/core'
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
 * AssertStateNode — fails the run if the bound record is not in the
 * expected state. Used by long-running workflows that must verify
 * nothing else changed the record while they waited.
 */
export class AssertStateNode implements IWorkflowNode {
  type = 'assert_state'
  category = 'logic' as const
  name = 'Assert State'
  description = 'Fail the workflow if the record is not in the expected state.'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>, _context: ExecutionContext): Promise<NodeOutput> {
    const item = input.items[0] || {}
    const modelName = parameters.model
    const recordId = parameters.recordIdFrom || item.id || item.recordId
    const expected: string | string[] = parameters.expected
    if (!modelName || !recordId || !expected) {
      throw new Error('AssertStateNode requires model, recordId, expected')
    }
    const ModelClass: any = resolveModelByNameOrTable(modelName)
    if (!ModelClass) throw new Error(`AssertStateNode: unknown model "${modelName}"`)

    const record = await ModelClass.findById(recordId)
    if (!record) throw new Error(`AssertStateNode: record ${recordId} not found`)

    const field = parameters.field || (ModelClass.workflow?.field) || 'status'
    const current = record[field]
    const allowed = Array.isArray(expected) ? expected : [expected]
    if (!allowed.includes(current)) {
      throw new Error(`AssertStateNode: ${modelName}#${recordId}.${field} is "${current}", expected one of ${JSON.stringify(allowed)}`)
    }
    return { items: [record], metadata: { asserted: current } }
  }
}
