import type { AgentState, AgentTool, AgentArtifact } from './AgentNode'

/**
 * ModuleAgent — base class for module-level specialized agents.
 *
 * Each module can register its own agent that understands its domain.
 * Agents are declared in the module's manifest.json and loaded by ModuleLoader.
 *
 * manifest.json:
 *   "agent": {
 *     "name": "CRM Agent",
 *     "description": "Manages leads, pipeline, and customer relationships",
 *     "handles": ["crm_query", "crm_action"],
 *     "models": ["crm_leads", "crm_stages", "crm_activities"],
 *     "entryPoint": "./agent.ts"
 *   }
 *
 * agent.ts:
 *   import { ModuleAgent } from '@buildlish/core'
 *   export default class CrmModuleAgent extends ModuleAgent {
 *     getTools() { ... }
 *     getSystemPrompt() { ... }
 *     async executeTool(name, input, state) { ... }
 *     getWorkflowHooks() { ... }
 *   }
 */
export abstract class ModuleAgent {
  /** Module code (e.g. 'crm', 'sales') */
  abstract readonly moduleCode: string

  /** Human-readable agent name */
  abstract readonly name: string

  /** Description of what this agent handles */
  abstract readonly description: string

  /** Intent types this agent can handle */
  abstract readonly handles: string[]

  /** Models this agent has domain expertise over */
  abstract readonly models: string[]

  /**
   * Return the tools this agent provides.
   * These are injected into the LLM's tool list when this agent is active.
   */
  abstract getTools(): AgentTool[]

  /**
   * Build the system prompt for this agent.
   * Should include domain knowledge, guidelines, and context.
   */
  abstract getSystemPrompt(state: AgentState): string

  /**
   * Execute a tool call. Return the result to feed back to the LLM.
   */
  abstract executeTool(
    toolName: string,
    input: Record<string, any>,
    state: AgentState
  ): Promise<{
    success: boolean
    result: any
    artifacts?: AgentArtifact[]
  }>

  /**
   * Optional: Return workflow hooks.
   * These fire when records transition through workflow states.
   */
  getWorkflowHooks(): WorkflowAgentHook[] {
    return []
  }

  /**
   * Optional: Provide additional context for a record.
   * Called by the Context Engine when building cross-module context.
   */
  async getRecordContext(
    _model: string,
    _recordId: string,
    _record: any
  ): Promise<{ title: string; data: any[] }[]> {
    return []
  }

  /**
   * StateGraph node function.
   * Wraps this agent's logic into the format expected by StateGraph.
   */
  async run(state: AgentState): Promise<Partial<AgentState>> {
    return {
      messages: [
        ...state.messages,
        {
          role: 'system',
          content: this.getSystemPrompt(state),
          agent: this.moduleCode,
        },
      ],
      tools: this.getTools(),
      visitedNodes: [...state.visitedNodes, this.moduleCode],
    }
  }
}

/**
 * Workflow hooks let agents react to record state transitions.
 *
 * Examples:
 * - When a lead is marked "won", auto-create a quotation
 * - When an order is "confirmed", notify the warehouse
 * - When an expense is "approved", create a journal entry
 */
export interface WorkflowAgentHook {
  /** Model this hook applies to (e.g. 'crm_leads') */
  model: string

  /** The workflow field being watched (e.g. 'status') */
  field: string

  /** Trigger conditions */
  trigger: {
    /** Transition from (specific state or '*' for any) */
    from: string | string[] | '*'
    /** Transition to (specific state or '*' for any) */
    to: string | string[] | '*'
  }

  /** What to do when triggered */
  action: WorkflowHookAction
}

export type WorkflowHookAction =
  | {
      /** Run the agent to decide what to do */
      type: 'agent'
      /** Prompt for the agent describing the situation */
      prompt: string
      /** Whether human approval is needed */
      requiresApproval?: boolean
    }
  | {
      /** Execute a specific function */
      type: 'function'
      /** Function to call with the record and transition info */
      handler: (record: any, transition: { from: string; to: string }) => Promise<void>
    }
  | {
      /** Create a record in another model */
      type: 'create_record'
      /** Target model */
      targetModel: string
      /** Field mapping: target field → source expression */
      mapping: Record<string, string | ((record: any) => any)>
      /** Whether human approval is needed */
      requiresApproval?: boolean
    }
  | {
      /** Send a notification */
      type: 'notify'
      /** Who to notify */
      recipients: 'assignee' | 'manager' | 'team' | string[]
      /** Message template */
      message: string
    }

/**
 * Registry of module-level agents.
 * Populated by ModuleLoader during startup.
 */
export class ModuleAgentRegistry {
  private static agents = new Map<string, ModuleAgent>()

  static register(agent: ModuleAgent): void {
    this.agents.set(agent.moduleCode, agent)
  }

  static get(moduleCode: string): ModuleAgent | undefined {
    return this.agents.get(moduleCode)
  }

  static getAll(): ModuleAgent[] {
    return Array.from(this.agents.values())
  }

  /**
   * Find the best agent for a given intent.
   */
  static findByIntent(intent: string): ModuleAgent | undefined {
    for (const agent of this.agents.values()) {
      if (agent.handles.includes(intent)) return agent
    }
    return undefined
  }

  /**
   * Find agents that have expertise over a specific model.
   */
  static findByModel(model: string): ModuleAgent[] {
    return Array.from(this.agents.values()).filter(a => a.models.includes(model))
  }

  /**
   * Collect all workflow hooks from all registered agents.
   */
  static getAllWorkflowHooks(): WorkflowAgentHook[] {
    const hooks: WorkflowAgentHook[] = []
    for (const agent of this.agents.values()) {
      hooks.push(...agent.getWorkflowHooks())
    }
    return hooks
  }
}
