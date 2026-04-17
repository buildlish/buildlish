import type { IWorkflowNode, NodeInput, NodeOutput } from '../../NodeRegistry'

export class McpToolTrigger implements IWorkflowNode {
  type = 'mcp_tool_trigger'
  category = 'trigger' as const
  name = 'MCP Tool Trigger'
  description = 'Triggers when an AI agent calls this workflow via MCP'
  inputs = 0
  outputs = 1

  async execute(input: NodeInput): Promise<NodeOutput> {
    return { items: input.items, metadata: { source: 'mcp' } }
  }
}
