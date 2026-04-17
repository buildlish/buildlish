import { logger } from '@buildlish/core'
import { NodeRegistry } from './NodeRegistry'

/**
 * WorkflowMCPBridge — Registers workflow tools in the MCP server.
 *
 * Makes workflows AI-native:
 * - workflow_execute: Run any workflow by code
 * - workflow_list: List available workflows
 * - workflow_list_node_types: List available node types for building
 * - Each mcpEnabled workflow becomes its own tool
 */
export class WorkflowMCPBridge {
  static async registerAll(): Promise<void> {
    try {
      const { MCPServer } = await import('@buildlish/core')
      if (!MCPServer || typeof MCPServer.registerTool !== 'function') {
        logger.debug('[WorkflowMCPBridge] MCPServer not available, skipping')
        return
      }

      // Register workflow management tools
      MCPServer.registerTool({
        name: 'workflow_execute',
        description: 'Execute a workflow automation by its code name with input data. Returns the execution result.',
        module: 'workflow',
        inputSchema: {
          type: 'object',
          properties: {
            code: { type: 'string', description: 'Workflow code (e.g., "welcome_email")' },
            inputData: { type: 'object', description: 'Input data for the workflow trigger' },
          },
          required: ['code'],
        },
      }, async (args: any) => {
        const { Workflow } = await import('../models/Workflow.model')
        const { WorkflowExecutor } = await import('./WorkflowExecutor')

        const wf = await (Workflow as any).findOne({ code: args.code, status: 'active' })
        if (!wf) return { content: [{ type: 'text', text: `Workflow "${args.code}" not found or inactive` }] }

        const result = await WorkflowExecutor.execute(wf.id, args.inputData || {}, 'mcp_tool')
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] }
      })

      MCPServer.registerTool({
        name: 'workflow_list',
        description: 'List all available workflows with their status and trigger type.',
        module: 'workflow',
        inputSchema: { type: 'object', properties: {} },
      }, async () => {
        const { Workflow } = await import('../models/Workflow.model')
        const result = await (Workflow as any).findAll({ orderBy: [{ field: 'name', direction: 'asc' }] })
        const workflows = (result.data || result || []).map((w: any) => ({
          code: w.code,
          name: w.name,
          status: w.status,
          triggerType: w.triggerType,
          mcpEnabled: w.mcpEnabled,
          executionCount: w.executionCount,
        }))
        return { content: [{ type: 'text', text: JSON.stringify(workflows, null, 2) }] }
      })

      MCPServer.registerTool({
        name: 'workflow_list_node_types',
        description: 'List all available workflow node types that can be used to build automations.',
        module: 'workflow',
        inputSchema: { type: 'object', properties: {} },
      }, async () => {
        const types = NodeRegistry.toSchema()
        return { content: [{ type: 'text', text: JSON.stringify(types, null, 2) }] }
      })

      // Register individual mcpEnabled workflows as dedicated tools
      await this.registerWorkflowTools()

      logger.info('[WorkflowMCPBridge] MCP tools registered')
    } catch (err: any) {
      // MCP might not be available in all environments
      logger.debug(`[WorkflowMCPBridge] Skipped: ${err.message}`)
    }
  }

  private static async registerWorkflowTools(): Promise<void> {
    try {
      const { Workflow } = await import('../models/Workflow.model')
      const { MCPServer } = await import('@buildlish/core')

      const result = await (Workflow as any).findAll({
        where: { status: 'active', mcpEnabled: true },
      })

      const workflows = result.data || result || []
      for (const wf of workflows) {
        const toolName = wf.mcpToolName || `wf_${wf.code}`
        MCPServer.registerTool({
          name: toolName,
          description: wf.mcpDescription || wf.description || `Execute workflow: ${wf.name}`,
          module: 'workflow',
          inputSchema: wf.mcpInputSchema || { type: 'object', properties: {} },
        }, async (args: any) => {
          const { WorkflowExecutor } = await import('./WorkflowExecutor')
          const result = await WorkflowExecutor.execute(wf.id, args, 'mcp_tool')
          return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] }
        })
      }

      if (workflows.length > 0) {
        logger.info(`[WorkflowMCPBridge] Registered ${workflows.length} workflow(s) as MCP tools`)
      }
    } catch {
      // Table might not exist yet
    }
  }

  /**
   * Re-register all workflow MCP tools (call after workflow CRUD).
   */
  static async refresh(): Promise<void> {
    await this.registerWorkflowTools()
  }
}
