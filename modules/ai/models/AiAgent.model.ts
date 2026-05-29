import { BaseModel, Model } from '@buildlish/core'

/**
 * AiAgent — a persistent agent definition with a routing description,
 * a stack of skills, and security defaults.
 *
 * An agent is more than a skill: it has identity (it can be addressed
 * directly via the messaging gateway), a model scope (which records
 * it's allowed to read/write), and survives across runs. Skills are
 * the verbs the agent reaches for inside a single run.
 */
@Model({
  tableName: 'ai_agents',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'A named agent (code + persona + skill stack + scope) that can be invoked directly or via policy.',
    module: 'ai',
    nameField: 'name',
    summaryFields: ['code', 'name', 'isActive', 'scope'],
  },
})
export class AiAgent extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 100, help: 'Used to address the agent from policies, messaging, and routes.' },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    sourceModule: { type: 'string', length: 100, help: 'Module that shipped this agent definition, when applicable.' },
    sourceFile: { type: 'string', length: 500 },

    persona: { type: 'text', help: 'Voice/tone instructions layered on top of skill system prompts.' },
    skills: { type: 'jsonb', help: 'Array of AiSkill codes this agent may compose.' },

    // The model scope this agent operates over. SecurityGate uses this
    // alongside the resolved user identity to gate row-level reads.
    scope: { type: 'jsonb', help: 'Array of { model, domain? } entries restricting the agent to a subset of records.' },

    providerId: { type: 'uuid', reference: { table: 'llm_providers', onDelete: 'SET NULL' } },

    // Defaults applied to every run unless overridden by the caller.
    defaultBudget: {
      type: 'jsonb',
      help: 'Per-invocation budget: { maxToolCalls, maxTokens, walltimeSeconds }.',
    },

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
