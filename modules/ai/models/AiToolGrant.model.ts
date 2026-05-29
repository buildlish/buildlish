import { BaseModel, Model } from '@buildlish/core'

/**
 * AiToolGrant — per-surface, per-persona tool allow-list (P2).
 *
 * The base MCPServer registers ~1000 tools (CRUD over every model
 * plus module-authoring verbs). Most of those should never be reachable
 * from a Slack DM, no matter what agent the user is talking to.
 *
 * A grant is a positive assertion: "users with persona P, talking
 * over surface S, may invoke tool T." SecurityGate.filterTools()
 * intersects the available tools with the union of grants for the
 * caller's (persona, surface) pair before the LLM sees the tool list.
 *
 * `personaCode = '*'` means any persona; `surfaceCode = '*'` means
 * any surface. `requiresApproval=true` overrides the tool's own
 * setting — useful for downgrading a default-approved tool to
 * always-approved on a high-risk surface like email.
 */
@Model({
  tableName: 'ai_tool_grants',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'Allow-list entry: which MCP tools are reachable from which (persona, surface) pairs.',
    module: 'ai',
    nameField: 'tool',
    summaryFields: ['tool', 'personaCode', 'surfaceCode', 'requiresApproval'],
  },
})
export class AiToolGrant extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    tool: { type: 'string', required: true, length: 200, help: 'Exact MCP tool name. Wildcards ("*") are intentionally NOT supported.' },
    personaCode: { type: 'string', length: 100, default: '*', help: '"*" means any persona' },
    surfaceCode: { type: 'string', length: 100, default: '*', help: '"*" means any surface (app, yahya_slack, yahya_email, etc.)' },

    requiresApproval: { type: 'boolean', default: false, help: 'Force-approval for this (tool, persona, surface) combination.' },

    note: { type: 'text', help: 'Why this grant exists — shown in the admin UI alongside the row.' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['tool', 'personaCode', 'surfaceCode'], unique: true },
    { columns: ['personaCode', 'surfaceCode'] },
  ]
}
