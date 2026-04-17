// State Graph (LangGraph-inspired runtime)
export { StateGraph, START, END } from './StateGraph'
export type { NodeFunction, ConditionalEdgeFn, GraphRunOptions } from './StateGraph'

// Agent state and utilities
export {
  createInitialState,
  loadRecordContext,
  describeModelForAgent,
} from './AgentNode'
export type {
  AgentState,
  ExtractedEntity,
  AgentContext,
  AgentMessage,
  AgentTool,
  ToolCallResult,
  AgentArtifact,
} from './AgentNode'

// Router (intent classification + entity extraction)
export { routerNode, routeByIntent } from './Router'
export type { IntentType } from './Router'

// Module-level agent system
export { ModuleAgent, ModuleAgentRegistry } from './ModuleAgent'
export type { WorkflowAgentHook, WorkflowHookAction } from './ModuleAgent'

// Workflow bridge
export { WorkflowAgentBridge } from './WorkflowAgentBridge'

// Built-in specialized agents
export { crmAgent } from './agents/CrmAgent'
export { salesAgent } from './agents/SalesAgent'
export { analystAgent } from './agents/AnalystAgent'

// Graph builder
export { buildAgentGraph } from './buildAgentGraph'
