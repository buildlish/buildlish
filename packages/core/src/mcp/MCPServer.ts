import { ModelRegistry } from '../model/registry'
import { ContextGraph } from '../context/ContextGraph'
import { ContextProviderRegistry } from '../context/ContextProviderRegistry'
import { logger } from '../logger'
import type { BaseModel } from '../model/BaseModel'

/**
 * MCP Resource — a readable data source exposed to AI clients.
 * Maps to Buildlish models and records.
 *
 * URI format: buildlish://{model}/{id?}
 */
export interface MCPResource {
  uri: string
  name: string
  description: string
  mimeType: string
}

/**
 * MCP Tool — an executable action exposed to AI clients.
 * Maps to Buildlish CRUD operations and server actions.
 */
export interface MCPTool {
  name: string
  description: string
  inputSchema: Record<string, any>
  /** If true, the AI must get human approval before executing */
  requiresApproval?: boolean
  /** Module that provides this tool */
  module?: string
}

/**
 * MCP Prompt — a reusable prompt template for common operations.
 */
export interface MCPPrompt {
  name: string
  description: string
  arguments: Array<{ name: string; description: string; required?: boolean }>
  template: string
}

/**
 * Tool execution result.
 */
export interface MCPToolResult {
  content: Array<{ type: 'text' | 'resource'; text?: string; resource?: MCPResource }>
  isError?: boolean
}

/**
 * MCPServer auto-generates an MCP-compatible interface from the ModelRegistry.
 *
 * Every registered model becomes:
 * - A browsable resource (read records)
 * - CRUD tools (create, update, delete, search)
 * - Action tools (server actions defined on the model)
 *
 * This means Claude Desktop, Cursor, or any MCP client can interact with
 * Buildlish natively — browse CRM leads, create sales orders, run reports.
 *
 * Follows the MCP specification: https://modelcontextprotocol.io
 */
export class MCPServer {
  private static resources = new Map<string, MCPResource>()
  private static tools = new Map<string, MCPTool>()
  private static prompts = new Map<string, MCPPrompt>()
  private static toolHandlers = new Map<string, (args: Record<string, any>) => Promise<MCPToolResult>>()
  private static built = false

  /**
   * Build MCP resources and tools from ModelRegistry.
   * Call after all modules are loaded.
   */
  static build(): void {
    this.resources.clear()
    this.tools.clear()
    this.prompts.clear()
    this.toolHandlers.clear()

    const allModels = ModelRegistry.getAllModels()

    for (const [tableName, ModelClass] of allModels) {
      const ai = (ModelClass as any).options?.ai || {}
      const className = ModelClass.name
      const description = ai.description || `${className} records`

      // Skip internal/system tables that shouldn't be AI-accessible
      if (ai.hidden) continue

      // ── Resources ──
      this.resources.set(`buildlish://${tableName}`, {
        uri: `buildlish://${tableName}`,
        name: className,
        description: `Browse ${description}`,
        mimeType: 'application/json',
      })

      // ── CRUD Tools ──
      this.registerModelTools(tableName, ModelClass, className, description, ai)
    }

    // ── System-level tools ──
    this.registerSystemTools()

    // ── Default prompts ──
    this.registerDefaultPrompts()

    this.built = true
    logger.info(`MCPServer built: ${this.resources.size} resources, ${this.tools.size} tools, ${this.prompts.size} prompts`)
  }

  private static registerModelTools(
    tableName: string,
    ModelClass: typeof BaseModel,
    className: string,
    description: string,
    ai: any
  ): void {
    const schema = (ModelClass as any).schema || {}
    const fieldDescriptions = this.buildFieldDescriptions(schema, ai)

    // Search/List
    this.tools.set(`${tableName}_search`, {
      name: `${tableName}_search`,
      description: `Search ${description}. Returns matching records with pagination.`,
      inputSchema: {
        type: 'object',
        properties: {
          query: { type: 'string', description: 'Search query (searches across text fields)' },
          domain: { type: 'array', description: 'Domain filter expression, e.g. [["status","=","active"]]' },
          limit: { type: 'number', description: 'Max records to return (default 20)', default: 20 },
          offset: { type: 'number', description: 'Skip N records for pagination', default: 0 },
          orderBy: { type: 'array', items: { type: 'string' }, description: 'Sort fields, prefix with - for DESC' },
          fields: { type: 'array', items: { type: 'string' }, description: 'Fields to return (default: all)' },
        },
      },
    })
    this.toolHandlers.set(`${tableName}_search`, async (args) => {
      const results = await ModelClass.findAll({
        domain: args.domain,
        limit: args.limit || 20,
        offset: args.offset || 0,
        orderBy: args.orderBy,
        select: args.fields,
      })
      return { content: [{ type: 'text', text: JSON.stringify(results, null, 2) }] }
    })

    // Read single record
    this.tools.set(`${tableName}_read`, {
      name: `${tableName}_read`,
      description: `Read a single ${className} record by ID.`,
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Record UUID' },
        },
        required: ['id'],
      },
    })
    this.toolHandlers.set(`${tableName}_read`, async (args) => {
      const record = await ModelClass.findById(args.id)
      if (!record) return { content: [{ type: 'text', text: `Record not found: ${args.id}` }], isError: true }
      return { content: [{ type: 'text', text: JSON.stringify(record, null, 2) }] }
    })

    // Create
    const writableFields = this.getWritableFields(schema)
    this.tools.set(`${tableName}_create`, {
      name: `${tableName}_create`,
      description: `Create a new ${className}. ${fieldDescriptions}`,
      requiresApproval: ai.approvalRequired?.includes('create') || false,
      inputSchema: {
        type: 'object',
        properties: writableFields,
        required: this.getRequiredFields(schema),
      },
    })
    this.toolHandlers.set(`${tableName}_create`, async (args) => {
      const record = await ModelClass.create(args)
      return { content: [{ type: 'text', text: JSON.stringify(record, null, 2) }] }
    })

    // Update
    this.tools.set(`${tableName}_update`, {
      name: `${tableName}_update`,
      description: `Update an existing ${className} record.`,
      requiresApproval: ai.approvalRequired?.includes('update') || false,
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Record UUID to update' },
          data: { type: 'object', description: 'Fields to update', properties: writableFields },
        },
        required: ['id', 'data'],
      },
    })
    this.toolHandlers.set(`${tableName}_update`, async (args) => {
      const record = await ModelClass.update(args.id, args.data)
      return { content: [{ type: 'text', text: JSON.stringify(record, null, 2) }] }
    })

    // Delete
    this.tools.set(`${tableName}_delete`, {
      name: `${tableName}_delete`,
      description: `Delete a ${className} record.`,
      requiresApproval: ai.approvalRequired?.includes('delete') ?? true,
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Record UUID to delete' },
        },
        required: ['id'],
      },
    })
    this.toolHandlers.set(`${tableName}_delete`, async (args) => {
      await ModelClass.delete(args.id)
      return { content: [{ type: 'text', text: `Deleted ${className} ${args.id}` }] }
    })

    // Server actions
    const actions = (ModelClass as any).actions || {}
    for (const [actionCode, actionDef] of Object.entries(actions) as [string, any][]) {
      this.tools.set(`${tableName}_action_${actionCode}`, {
        name: `${tableName}_action_${actionCode}`,
        description: `${actionDef.label || actionCode}: Execute action on ${className} record(s).${actionDef.confirm ? ` Warning: ${actionDef.confirm}` : ''}`,
        requiresApproval: true,
        inputSchema: {
          type: 'object',
          properties: {
            ids: { type: 'array', items: { type: 'string' }, description: 'Record UUIDs to act on' },
            params: { type: 'object', description: 'Optional action parameters' },
          },
          required: ['ids'],
        },
      })
      this.toolHandlers.set(`${tableName}_action_${actionCode}`, async (args) => {
        const result = await ModelClass.callMethod(actionDef.method || actionCode, args.ids, args.params)
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] }
      })
    }
  }

  private static registerSystemTools(): void {
    // List all models
    this.tools.set('system_list_models', {
      name: 'system_list_models',
      description: 'List all available models/tables in the system with their field schemas.',
      inputSchema: { type: 'object', properties: {} },
    })
    this.toolHandlers.set('system_list_models', async () => {
      const models = Array.from(ModelRegistry.getAllModels().entries()).map(([table, Model]) => ({
        table,
        class: Model.name,
        fields: Object.keys((Model as any).schema || {}),
        description: (Model as any).options?.ai?.description,
      }))
      return { content: [{ type: 'text', text: JSON.stringify(models, null, 2) }] }
    })

    // Get model schema
    this.tools.set('system_model_schema', {
      name: 'system_model_schema',
      description: 'Get the full field schema for a model, including types, references, and constraints.',
      inputSchema: {
        type: 'object',
        properties: { model: { type: 'string', description: 'Table name' } },
        required: ['model'],
      },
    })
    this.toolHandlers.set('system_model_schema', async (args) => {
      const Model = ModelRegistry.get(args.model)
      if (!Model) return { content: [{ type: 'text', text: `Model not found: ${args.model}` }], isError: true }
      return { content: [{ type: 'text', text: JSON.stringify((Model as any).schema, null, 2) }] }
    })

    // Get context graph
    this.tools.set('system_context_graph', {
      name: 'system_context_graph',
      description: 'Get the relationship graph showing how all models are connected via foreign keys.',
      inputSchema: { type: 'object', properties: {} },
    })
    this.toolHandlers.set('system_context_graph', async () => {
      return { content: [{ type: 'text', text: JSON.stringify(ContextGraph.toJSON(), null, 2) }] }
    })

    // Get record context
    this.tools.set('system_record_context', {
      name: 'system_record_context',
      description: 'Get cross-module context for a record — related records, summaries, and insights from all modules.',
      inputSchema: {
        type: 'object',
        properties: {
          model: { type: 'string', description: 'Table name' },
          id: { type: 'string', description: 'Record UUID' },
        },
        required: ['model', 'id'],
      },
    })
    this.toolHandlers.set('system_record_context', async (args) => {
      const Model = ModelRegistry.get(args.model)
      if (!Model) return { content: [{ type: 'text', text: `Model not found: ${args.model}` }], isError: true }
      const record = await Model.findById(args.id)
      if (!record) return { content: [{ type: 'text', text: `Record not found: ${args.id}` }], isError: true }
      const sections = await ContextProviderRegistry.getContext(args.model, args.id, record)
      return { content: [{ type: 'text', text: JSON.stringify({ record, context: sections }, null, 2) }] }
    })
  }

  private static registerDefaultPrompts(): void {
    this.prompts.set('analyze_record', {
      name: 'analyze_record',
      description: 'Analyze a specific record with full cross-module context',
      arguments: [
        { name: 'model', description: 'The model/table name', required: true },
        { name: 'id', description: 'The record ID', required: true },
      ],
      template: 'Analyze the {{model}} record with ID {{id}}. First read the record, then get its context to understand all related information across modules. Provide insights and suggested next actions.',
    })

    this.prompts.set('report_query', {
      name: 'report_query',
      description: 'Generate a report by querying business data',
      arguments: [
        { name: 'question', description: 'The business question to answer', required: true },
      ],
      template: 'Answer this business question: "{{question}}". First list available models to understand the data structure, then query the relevant models to gather data, and present a clear answer with numbers.',
    })

    this.prompts.set('bulk_operation', {
      name: 'bulk_operation',
      description: 'Perform a bulk operation on multiple records',
      arguments: [
        { name: 'model', description: 'The model/table name', required: true },
        { name: 'action', description: 'What to do (e.g., "update status to active", "delete all drafts")', required: true },
      ],
      template: 'Perform this bulk operation on {{model}}: {{action}}. First search for matching records, confirm what will be affected, then execute the operation with appropriate caution.',
    })
  }

  // ── Public API ──

  /**
   * List all available resources.
   */
  static listResources(): MCPResource[] {
    if (!this.built) this.build()
    return Array.from(this.resources.values())
  }

  /**
   * List all available tools.
   */
  static listTools(): MCPTool[] {
    if (!this.built) this.build()
    return Array.from(this.tools.values())
  }

  /**
   * List all available prompts.
   */
  static listPrompts(): MCPPrompt[] {
    if (!this.built) this.build()
    return Array.from(this.prompts.values())
  }

  /**
   * Execute a tool by name.
   */
  static async executeTool(name: string, args: Record<string, any>): Promise<MCPToolResult> {
    if (!this.built) this.build()
    const handler = this.toolHandlers.get(name)
    if (!handler) {
      return { content: [{ type: 'text', text: `Unknown tool: ${name}` }], isError: true }
    }
    return handler(args)
  }

  /**
   * Get a tool definition by name.
   */
  static getTool(name: string): MCPTool | undefined {
    if (!this.built) this.build()
    return this.tools.get(name)
  }

  /**
   * Register a custom tool (from a module).
   */
  static registerTool(
    tool: MCPTool,
    handler: (args: Record<string, any>) => Promise<MCPToolResult>
  ): void {
    this.tools.set(tool.name, tool)
    this.toolHandlers.set(tool.name, handler)
  }

  /**
   * Register a custom prompt (from a module).
   */
  static registerPrompt(prompt: MCPPrompt): void {
    this.prompts.set(prompt.name, prompt)
  }

  /**
   * Rebuild after module changes.
   */
  static rebuild(): void {
    this.built = false
    this.build()
  }

  // ── Helpers ──

  private static buildFieldDescriptions(schema: Record<string, any>, ai: any): string {
    const parts: string[] = []
    for (const [name, def] of Object.entries(schema) as [string, any][]) {
      if (['id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'tenantId', 'deletedAt'].includes(name)) continue
      const aiField = ai?.fields?.[name] || {}
      // Hidden fields are intentionally excluded from any AI-visible
      // description so PII / secrets / internal state don't reach the
      // LLM via the tool catalog.
      if (aiField.hidden) continue
      const desc = aiField.description || name
      const type = def.type
      const ref = def.reference ? ` (→ ${def.reference.table})` : ''
      const req = def.required ? ' [required]' : ''
      const enumVals = def.enum ? ` [${def.enum.join('|')}]` : ''
      // Surface the safety + lifecycle signals an agent needs to make
      // the right call: `danger`/`caution` (request approval),
      // `computed` (read-only — don't write directly), `triggers`
      // (downstream side-effects), `ownerRole` (who normally sets it).
      const danger = aiField.danger && aiField.danger !== 'none' ? ` [${aiField.danger}]` : ''
      const computed = aiField.computed ? ' [computed]' : ''
      const triggers = aiField.triggers?.length ? ` (triggers: ${aiField.triggers.join('; ')})` : ''
      const owner = aiField.ownerRole ? ` (owner: ${aiField.ownerRole})` : ''
      const examples = aiField.examples?.length ? ` e.g. ${aiField.examples.slice(0, 3).map((e: any) => JSON.stringify(e)).join(', ')}` : ''
      const semantics = aiField.valueSemantics ? `; ${aiField.valueSemantics}` : ''
      parts.push(`${name}: ${type}${ref}${req}${enumVals}${danger}${computed}${owner} — ${desc}${semantics}${examples}${triggers}`)
    }
    return parts.length > 0 ? `Fields: ${parts.join('; ')}` : ''
  }

  private static getWritableFields(schema: Record<string, any>): Record<string, any> {
    const fields: Record<string, any> = {}
    const skip = new Set(['id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'tenantId', 'deletedAt'])

    for (const [name, def] of Object.entries(schema) as [string, any][]) {
      if (skip.has(name)) continue
      if (def.virtual || def.compute) continue

      const prop: any = { description: name }
      switch (def.type) {
        case 'string': case 'text': case 'email': case 'url': case 'phone': case 'slug': case 'color': case 'password':
          prop.type = 'string'; break
        case 'integer': case 'bigint': case 'smallint': case 'serial': case 'bigserial':
          prop.type = 'integer'; break
        case 'decimal': case 'numeric': case 'real': case 'float': case 'double': case 'money':
          prop.type = 'number'; break
        case 'boolean':
          prop.type = 'boolean'; break
        case 'uuid':
          prop.type = 'string'; prop.format = 'uuid'; break
        case 'date': case 'timestamptz': case 'timestamp':
          prop.type = 'string'; prop.format = 'date-time'; break
        case 'json': case 'jsonb':
          prop.type = 'object'; break
        case 'enum':
          prop.type = 'string'; prop.enum = def.enum; break
        default:
          prop.type = 'string'
      }
      fields[name] = prop
    }
    return fields
  }

  private static getRequiredFields(schema: Record<string, any>): string[] {
    const skip = new Set(['id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'tenantId', 'deletedAt'])
    return Object.entries(schema)
      .filter(([name, def]: [string, any]) => def.required && !skip.has(name))
      .map(([name]) => name)
  }
}
