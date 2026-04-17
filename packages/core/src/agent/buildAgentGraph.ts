import { StateGraph, START, END } from './StateGraph'
import type { AgentState } from './AgentNode'
import { routerNode, routeByIntent } from './Router'
import { crmAgent } from './agents/CrmAgent'
import { salesAgent } from './agents/SalesAgent'
import { analystAgent } from './agents/AnalystAgent'
import { ModuleAgentRegistry } from './ModuleAgent'

/**
 * Build the default multi-agent graph.
 *
 *   ┌──────────┐
 *   │  START    │
 *   └────┬─────┘
 *        │
 *   ┌────▼─────┐
 *   │  Router   │── classifies intent, extracts entities
 *   └────┬─────┘
 *        │ (conditional)
 *   ┌────┼──────┬──────────┬──────────┐
 *   │    │      │          │          │
 *   ▼    ▼      ▼          ▼          ▼
 *  crm  sales  analyst  builder   general
 *   │    │      │          │          │
 *   └────┴──────┴──────────┴──────────┘
 *        │
 *   ┌────▼─────┐
 *   │   END     │
 *   └──────────┘
 *
 * Module-level agents are dynamically injected from ModuleAgentRegistry.
 * If a module registers its own agent, it overrides the built-in one.
 */
export function buildAgentGraph(): StateGraph<AgentState> {
  const graph = new StateGraph<AgentState>()

  // Core nodes
  graph.addNode('router', routerNode)

  // Check if modules have registered their own agents
  const moduleAgents = ModuleAgentRegistry.getAll()
  const registeredModules = new Set(moduleAgents.map(a => a.moduleCode))

  // Add built-in agents (unless overridden by module-level agents)
  if (!registeredModules.has('crm')) {
    graph.addNode('crm', crmAgent)
  }
  if (!registeredModules.has('sales')) {
    graph.addNode('sales', salesAgent)
  }
  if (!registeredModules.has('analyst')) {
    graph.addNode('analyst', analystAgent)
  }

  // Add module-level agents
  for (const agent of moduleAgents) {
    graph.addNode(agent.moduleCode, (state) => agent.run(state))
  }

  // General fallback — pass through with no special tools
  graph.addNode('general', async (state) => ({
    messages: [
      ...state.messages,
      {
        role: 'system',
        content: 'You are a helpful ERP assistant. Answer general questions about the system, users, settings, and configuration.',
        agent: 'general',
      },
    ],
    visitedNodes: [...state.visitedNodes, 'general'],
  }))

  // Builder node — delegates to the existing AgentOrchestrator
  graph.addNode('builder', async (state) => ({
    messages: [
      ...state.messages,
      {
        role: 'system',
        content: 'You are the Builder Agent. Route this request to the AgentOrchestrator for module generation.',
        agent: 'builder',
      },
    ],
    targetAgent: 'builder',
    visitedNodes: [...state.visitedNodes, 'builder'],
  }))

  // Edges
  graph.addEdge(START, 'router')
  graph.addConditionalEdge('router', routeByIntent, {
    crm: 'crm',
    sales: 'sales',
    analyst: 'analyst',
    builder: 'builder',
    general: 'general',
  })

  // All agents lead to END
  graph.addEdge('crm', END)
  graph.addEdge('sales', END)
  graph.addEdge('analyst', END)
  graph.addEdge('builder', END)
  graph.addEdge('general', END)

  return graph
}
