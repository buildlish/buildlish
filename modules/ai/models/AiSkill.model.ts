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

    // ── Graph attachment ───────────────────────────────────────
    // Keys of `knowledge_nodes` this skill is anchored to (typed
    // form, e.g. ['model:crm_leads', 'field:crm_leads.email']).
    // The SkillIndexer materialises one `attached_to` edge per
    // key into knowledge_links; the AI walks the graph from focal
    // context to discover the skill.
    attachedNodes: { type: 'jsonb', help: 'Array of node keys to attach this skill to. Drives graph discovery.' },

    // ── Progressive disclosure references ──────────────────────
    // Hermes-style sidecar files. Each: { path, summary }. Lets
    // the LLM call skill.view_reference(code, path) to load a
    // specific template / example without paying for the whole
    // skill body.
    //
    // Column name is `referenceFiles` (NOT `references`) because
    // `references` is a PostgreSQL reserved word and the DDL
    // builder emits unquoted identifiers — using it would break
    // CREATE TABLE and every subsequent query against the model.
    referenceFiles: { type: 'jsonb', help: 'Sidecar reference files (templates, examples). Format: [{path,summary}].' },

    // ── Lifecycle ──────────────────────────────────────────────
    requires: { type: 'jsonb', help: 'Hard dependencies: {modules,tools,permissions}. Filter pre-invocation.' },

    // ── Stats — self-improvement signal ────────────────────────
    // Updated by AiRunStatsHook. Drives node score, ranking in
    // graph slice, and SkillProposer.refactor() targeting.
    usageCount: { type: 'integer', default: 0 },
    successCount: { type: 'integer', default: 0 },
    failureCount: { type: 'integer', default: 0 },
    avgDurationMs: { type: 'integer', default: 0 },
    avgVerdictScore: { type: 'float', default: 0.5 },
    lastUsedAt: { type: 'timestamptz' },

    // ── Versioning ─────────────────────────────────────────────
    version: { type: 'integer', default: 1 },
    parentSkillId: { type: 'uuid', reference: { table: 'ai_skills', onDelete: 'SET NULL' }, help: 'Previous version this one supersedes.' },
    authorType: { type: 'enum', enumName: 'ai_skill_author_type', enum: ['user','agent','system','proposer'], default: 'system' },
    authorRef: { type: 'string', length: 100, help: 'User id, agent code, or proposer signature.' },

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
    { columns: ['parentSkillId'] },
    { columns: ['authorType'] },
  ]
}
