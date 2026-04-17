import type { IWorkflowNode, NodeInput, NodeOutput } from '../../NodeRegistry'

export class AggregateNode implements IWorkflowNode {
  type = 'aggregate'
  category = 'data' as const
  name = 'Aggregate'
  description = 'Summarize items with count, sum, average, min, max operations'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>): Promise<NodeOutput> {
    const { operations, groupBy } = parameters
    // operations: Array<{ field, operation: 'count'|'sum'|'avg'|'min'|'max', alias }>

    const items = input.items

    if (!operations || operations.length === 0) {
      return { items: [{ count: items.length }] }
    }

    const result: Record<string, any> = { count: items.length }

    for (const op of operations) {
      const values = items.map(i => i[op.field]).filter((v: any) => v !== null && v !== undefined)
      const numValues = values.map(Number).filter((v: number) => !isNaN(v))
      const alias = op.alias || `${op.operation}_${op.field}`

      switch (op.operation) {
        case 'count': result[alias] = values.length; break
        case 'sum': result[alias] = numValues.reduce((a: number, b: number) => a + b, 0); break
        case 'avg': result[alias] = numValues.length > 0 ? numValues.reduce((a: number, b: number) => a + b, 0) / numValues.length : 0; break
        case 'min': result[alias] = numValues.length > 0 ? Math.min(...numValues) : null; break
        case 'max': result[alias] = numValues.length > 0 ? Math.max(...numValues) : null; break
      }
    }

    return { items: [result] }
  }
}
