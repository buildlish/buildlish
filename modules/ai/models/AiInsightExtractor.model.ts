import { BaseModel, Model } from '@buildlish/core'

/**
 * AiInsightExtractor — declarative rule that turns model events into
 * AiMemory rows.
 *
 * Sister table to AiPolicy: same trigger shape (`targetModel + event
 * + condition`), but the action is "run an extractor that emits zero
 * or more memories" rather than "run an agent loop." Separated so
 * insight extraction can be reasoned about, budgeted, and disabled
 * independently of full agent fires.
 *
 * Extractors come in two flavors:
 *
 *   - `template` — pure prompt-template extraction. The system
 *     renders `prompt` with the record and asks the LLM for a JSON
 *     array of `{ text, kind, scope, confidence }`. Cheapest path;
 *     no skill code needed.
 *
 *   - `skill` — names an AiSkill (file-system or DB) that handles the
 *     extraction itself. Used when you need to call other tools (e.g.
 *     pull aging-report numbers before drawing an accounting insight).
 *
 * Budget caps are enforced by `InsightExtractor.run()` per-extractor,
 * per-(extractor, recordId), and per-tenant — same three layers the
 * PolicyRunner uses.
 */
@Model({
  tableName: 'ai_insight_extractors',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: true,
  ai: {
    description: 'Declarative rule: on (targetModel, event), run an extractor that produces AiMemory rows.',
    module: 'ai',
    nameField: 'name',
    summaryFields: ['code', 'name', 'targetModel', 'event', 'kind', 'isActive'],
    approvalRequired: ['create', 'update', 'delete'],
  },
})
export class AiInsightExtractor extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 100 },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },

    // ── Trigger ──
    targetModel: { type: 'string', required: true, length: 100 },
    event: { type: 'enum', enum: ['created', 'updated', 'deleted', 'status_changed', 'cron'], required: true },
    condition: { type: 'jsonb', help: 'Domain expression evaluated against the record.' },
    cronExpression: { type: 'string', length: 100 },

    // ── Action ──
    kind: { type: 'enum', enum: ['template', 'skill'], default: 'template' },
    prompt: { type: 'text', help: 'When kind=template, the LLM prompt. Supports `{{record.x}}` interpolation.' },
    skillCode: { type: 'string', length: 100, help: 'When kind=skill, the AiSkill code to invoke.' },

    // ── Memory defaults applied to every emitted row ──
    memoryScope: { type: 'enum', enum: ['tenant', 'team', 'user', 'agent'], default: 'tenant' },
    memoryAgentCode: { type: 'string', length: 100, help: 'When memoryScope=agent, the agent that may see these memories.' },

    providerId: { type: 'uuid', reference: { table: 'llm_providers', onDelete: 'SET NULL' } },

    // ── Caps ──
    cooldownSeconds: { type: 'integer', default: 60, help: 'Per-(extractor, recordId) cool-down; prevents flapping updates from spamming memories.' },
    maxFiresPerHour: { type: 'integer', default: 30 },
    maxMemoriesPerFire: { type: 'integer', default: 5, help: 'Truncate the extractor output if it tries to emit more than this.' },

    isActive: { type: 'boolean', default: true },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['targetModel', 'event'] },
    { columns: ['isActive'] },
  ]
}
