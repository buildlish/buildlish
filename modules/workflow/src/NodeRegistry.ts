import { logger } from '@buildlish/core'

export interface NodeInput {
  items: any[]
  metadata: Record<string, any>
}

export interface NodeOutput {
  items: any[]
  routeTo?: string  // For branching nodes (if/switch): which output handle to follow
  metadata?: Record<string, any>
}

export interface ExecutionContext {
  executionId: string
  workflowId: string
  nodeOutputs: Map<string, NodeOutput>
  triggerData: any
  credentials: Record<string, any>
  expressionEngine: any
  depth: number  // Sub-workflow recursion depth (max 10)
  /** Buildlish user this execution runs as. Nodes that mutate (AI agent
   *  invocations, MCP tool calls, yahya sends) MUST pass this through so
   *  SecurityGate evaluates permissions against a real identity rather
   *  than running as an anonymous service account. */
  userId?: string | null
  tenantId?: string | null
  /** Workflow code (not just id) — used by integration nodes for audit
   *  trail and memory provenance ("episode from workflow X"). */
  workflowCode?: string | null
}

export interface IWorkflowNode {
  type: string
  category: 'trigger' | 'logic' | 'action' | 'data'
  name: string
  description: string
  inputs: number   // Number of input handles (0 for triggers)
  outputs: number  // Number of output handles (2 for if/switch)

  execute(
    input: NodeInput,
    parameters: Record<string, any>,
    context: ExecutionContext
  ): Promise<NodeOutput>
}

/**
 * NodeRegistry — Registry of available workflow node types.
 * Each node type implements IWorkflowNode and is registered by its `type` string.
 */
export class NodeRegistry {
  private static nodes = new Map<string, IWorkflowNode>()

  static register(node: IWorkflowNode): void {
    this.nodes.set(node.type, node)
    logger.debug(`[Workflow] Registered node type: ${node.type}`)
  }

  static get(type: string): IWorkflowNode | undefined {
    return this.nodes.get(type)
  }

  static getAll(): IWorkflowNode[] {
    return Array.from(this.nodes.values())
  }

  static listTypes(): string[] {
    return Array.from(this.nodes.keys())
  }

  static getByCategory(category: string): IWorkflowNode[] {
    return this.getAll().filter(n => n.category === category)
  }

  static toSchema(): Array<{ type: string; category: string; name: string; description: string; inputs: number; outputs: number }> {
    return this.getAll().map(n => ({
      type: n.type,
      category: n.category,
      name: n.name,
      description: n.description,
      inputs: n.inputs,
      outputs: n.outputs,
    }))
  }
}
