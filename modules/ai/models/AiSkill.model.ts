import { BaseModel, Model } from '@buildlish/core'

/**
 * AiSkill — a unit of capability an agent can invoke.
 *
 * Two sources populate this table:
 *
 *   1. File-system discovery — at boot, SkillRegistry walks
 *      `modules/{any}/ai/skills/*.ts` and inserts a row per skill it
 *      finds. `sourceModule` records where it came from so an admin
 *      can audit what shipped with which module.
 *
 *   2. UI-authored — operators can compose skills in the AI app
 *      (system prompt + tool allow-list + LLM provider). These have
 *      `sourceModule = null` and live entirely as data.
 *
 * The `tools` field is the *declared* tool allow-list. SecurityGate
 * enforces it at call time, regardless of what the LLM tries to do.
 */
@Model({
  tableName: 'ai_skills',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A capability (system prompt + tool allow-list + provider preference) that agents can invoke or compose.',
    module: 'ai',
    nameField: 'name',
    summaryFields: ['code', 'name', 'sourceModule', 'isActive'],
  },
})
export class AiSkill extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 100, help: 'Stable identifier referenced by agents and policies.' },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text', help: 'Used by the router LLM to decide when to dispatch to this skill.' },

    sourceModule: { type: 'string', length: 100, help: 'Module code that shipped this skill, or NULL when UI-authored.' },
    sourceFile: { type: 'string', length: 500, help: 'Path under the source module — e.g. ai/skills/SummarizeLead.ts' },

    systemPrompt: { type: 'text', help: 'Persona + instructions prepended to every invocation.' },
    inputSchema: { type: 'jsonb', help: 'JSON Schema describing the skill\'s input arguments.' },

    // The declared allow-list. SecurityGate strips any MCP tool not on
    // this list before the LLM ever sees the tool catalog. `*` is
    // intentionally NOT supported — every tool must be enumerated.
    tools: { type: 'jsonb', help: 'Array of MCP tool names the skill is permitted to call.' },

    // Optional preferred provider; falls back to defaultFor='reasoning'.
    providerId: { type: 'uuid', reference: { table: 'llm_providers', onDelete: 'SET NULL' } },

    isActive: { type: 'boolean', default: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['sourceModule'] },
    { columns: ['isActive'] },
  ]
}
