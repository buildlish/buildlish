import { ModelRegistry } from '../model/registry'
import { ContextGraph } from '../context/ContextGraph'
import { ContextProviderRegistry } from '../context/ContextProviderRegistry'

/**
 * Shared state that flows through the agent graph.
 * Each node reads from and writes patches to this state.
 */
export interface AgentState {
  /** Original user message */
  input: string

  /** Classified intent of the message */
  intent?: string

  /** Which specialized agent should handle this */
  targetAgent?: string

  /** Domain entities mentioned (models, records, field names) */
  entities?: ExtractedEntity[]

  /** Context loaded from the Context Engine */
  context?: AgentContext

  /** Messages accumulated during the agent loop */
  messages: AgentMessage[]

  /** Tools available to the current agent */
  tools?: AgentTool[]

  /** Tool call results from the current agent iteration */
  toolResults?: ToolCallResult[]

  /** Accumulated artifacts (generated code, files) */
  artifacts: AgentArtifact[]

  /** Final response text */
  response?: string

  /** Whether human approval is needed before executing */
  needsApproval?: boolean

  /** Description of what needs approval */
  approvalDescription?: string

  /** Error if something went wrong */
  error?: string

  /** Total tokens consumed */
  tokensUsed: number

  /** Which nodes have been visited (for loop detection) */
  visitedNodes: string[]

  /** Arbitrary metadata for inter-agent communication */
  metadata: Record<string, any>
}

export interface ExtractedEntity {
  type: 'model' | 'record' | 'field' | 'action' | 'module' | 'value'
  name: string
  value?: string
  confidence: number
}

export interface AgentContext {
  /** Current model being discussed */
  activeModel?: string
  /** Current record ID */
  activeRecordId?: string
  /** Cross-module context sections */
  sections?: Array<{ title: string; data: any[] }>
  /** Graph relationships for the active model */
  graph?: { nodes: string[]; edges: any[] }
  /** User preferences and permissions */
  user?: { id: string; name: string; roles: string[] }
  /** Tenant info */
  tenant?: { id: string; name: string }
}

export interface AgentMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  toolCallId?: string
  toolUses?: Array<{ id: string; name: string; input: any }>
  agent?: string // which agent produced this message
}

export interface AgentTool {
  name: string
  description: string
  parameters: Record<string, any>
  requiresApproval?: boolean
  agent?: string // which agent owns this tool
}

export interface ToolCallResult {
  toolCallId: string
  toolName: string
  result: any
  success: boolean
  agent: string
}

export interface AgentArtifact {
  type: string
  name: string
  filePath?: string
  content: string
  language?: string
  agent: string
}

/**
 * Create initial state for a new agent graph invocation.
 */
export function createInitialState(input: string, metadata?: Record<string, any>): AgentState {
  return {
    input,
    messages: [],
    artifacts: [],
    tokensUsed: 0,
    visitedNodes: [],
    metadata: metadata || {},
  }
}

/**
 * Load context from the Context Engine for a given model + record.
 * Used by specialized agents to understand cross-module relationships.
 */
export async function loadRecordContext(
  modelName: string,
  recordId: string
): Promise<AgentContext> {
  const ModelClass = ModelRegistry.get(modelName)
  if (!ModelClass) return { activeModel: modelName }

  const record = await ModelClass.findById(recordId)
  if (!record) return { activeModel: modelName }

  // Get context sections from providers
  const sections = await ContextProviderRegistry.getContext(modelName, recordId, record)

  // Get graph adjacency
  const outEdges = ContextGraph.getReferences(modelName)
  const inEdges = ContextGraph.getReferencedBy(modelName)
  const graph = {
    nodes: [
      modelName,
      ...outEdges.map(e => e.to),
      ...inEdges.map(e => e.from),
    ].filter((v, i, a) => a.indexOf(v) === i),
    edges: [
      ...outEdges.map(e => ({ from: modelName, to: e.to, field: e.fromField, direction: 'out' })),
      ...inEdges.map(e => ({ from: e.from, to: modelName, field: e.fromField, direction: 'in' })),
    ],
  }

  return {
    activeModel: modelName,
    activeRecordId: recordId,
    sections: sections.map(s => ({ title: s.label, data: s.data })),
    graph,
  }
}

/**
 * Build a system prompt section describing a model's AI metadata.
 * Used by specialized agents to understand the domain.
 */
export function describeModelForAgent(modelName: string): string {
  const ModelClass = ModelRegistry.get(modelName)
  if (!ModelClass) return `Model "${modelName}" not found.`

  const opts = (ModelClass as any).options || {}
  const ai = opts.ai || {}
  const schema = (ModelClass as any).schema || {}

  const lines: string[] = [
    `## ${modelName}`,
    ai.description || `Table: ${opts.tableName || modelName}`,
    '',
  ]

  // Fields with AI descriptions
  const fieldEntries = Object.entries(schema).filter(([_, def]: [string, any]) => {
    return !def.primary && !['createdAt', 'updatedAt', 'deletedAt', 'createdBy', 'updatedBy'].includes(_)
  })

  if (fieldEntries.length > 0) {
    lines.push('**Fields:**')
    for (const [name, def] of fieldEntries) {
      const fieldDef = def as any
      const aiField = ai.fields?.[name]
      if (aiField?.hidden) continue
      const desc = aiField?.description || ''
      const role = aiField?.role ? ` [${aiField.role}]` : ''
      const type = fieldDef.type || 'unknown'
      lines.push(`- \`${name}\` (${type})${role}: ${desc}`)
    }
    lines.push('')
  }

  // Relationships
  const relations = (ModelClass as any).relations
  if (relations) {
    lines.push('**Relations:**')
    for (const [name, rel] of Object.entries(relations)) {
      const r = rel as any
      lines.push(`- ${name}: ${r.type} → ${r.model} (${r.foreignKey})`)
    }
    lines.push('')
  }

  // Workflow
  const workflow = (ModelClass as any).workflow
  if (workflow) {
    const states = Object.keys(workflow.states || {}).join(' → ')
    lines.push(`**Workflow:** ${workflow.field}: ${states}`)
    lines.push('')
  }

  return lines.join('\n')
}
