import type { IWorkflowNode, NodeInput, NodeOutput, ExecutionContext } from '../../NodeRegistry'

export class AiAgentNode implements IWorkflowNode {
  type = 'ai_agent'
  category = 'action' as const
  name = 'AI Agent'
  description = 'Run an AI agent with a prompt template. Uses the Buildlish agent system.'
  inputs = 1
  outputs = 1

  async execute(input: NodeInput, parameters: Record<string, any>, context: ExecutionContext): Promise<NodeOutput> {
    const { prompt, model, agentType } = parameters
    if (!prompt) throw new Error('AI Agent requires a prompt')

    // Try to use the agent system
    try {
      const { buildAgentGraph, createInitialState } = await import('@buildlish/core')

      const state = createInitialState(prompt)
      const graph = buildAgentGraph()
      const result = await graph.invoke(state)

      return {
        items: [{
          response: result.response || result.messages?.[result.messages.length - 1]?.content,
          artifacts: result.artifacts || [],
          intent: result.intent,
        }],
      }
    } catch {
      // Agent system not available — return a placeholder
      return {
        items: [{
          response: `[AI Agent not configured] Prompt: ${prompt}`,
          prompt,
          inputData: input.items[0],
        }],
      }
    }
  }
}
