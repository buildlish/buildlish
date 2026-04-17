import { createContext, runInContext } from 'vm'
import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

export class CodeNode implements IWorkflowNode {
  type = 'code'
  category = 'action' as const
  name = 'Code'
  description = 'Execute custom JavaScript code to transform data'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>, context: ExecutionContext): Promise<NodeOutput> {
    const { code, mode = 'transform' } = parameters
    if (!code) throw new Error('Code node requires code parameter')

    const timeout = 10_000  // 10 second max

    // Build sandboxed context
    const sandbox: Record<string, any> = {
      $input: input.items,
      $item: input.items[0] || {},
      $nodes: Object.fromEntries(context.nodeOutputs),
      JSON,
      Math,
      Date,
      parseInt,
      parseFloat,
      String,
      Number,
      Boolean,
      Array,
      Object,
      console: { log: () => {} },  // no-op console
      result: null,
    }

    const ctx = createContext(sandbox)

    try {
      // Wrap code to capture return value
      const wrappedCode = `
        (async () => {
          ${code}
        })().then(r => { result = r })
      `

      const script = runInContext(wrappedCode, ctx, { timeout })
      await sandbox.result

      const output = sandbox.result !== null && sandbox.result !== undefined
        ? sandbox.result
        : input.items

      return {
        items: Array.isArray(output) ? output : [output],
      }
    } catch (err: any) {
      throw new Error(`Code execution failed: ${err.message}`)
    }
  }
}
