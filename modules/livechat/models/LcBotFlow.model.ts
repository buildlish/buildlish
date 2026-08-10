import { BaseModel, Model } from '@buildlish/core'

/**
 * LcBotFlow — versioned chatbot script: ordered steps with branching,
 * AI fallback, and a hand-off-to-human escape hatch. One flow can be
 * the default for a channel or kicked off by an intent.
 */
@Model({ tableName: 'lc_bot_flows', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class LcBotFlow extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    flowKind: {
      type: 'enum', enumName: 'lc_bot_flow_kind_enum',
      enum: ['greeting', 'pre_chat_qualifier', 'faq_bot', 'order_status', 'lead_capture', 'appointment_booking', 'product_finder', 'support_triage', 'csat_collect', 'ai_assistant', 'custom'],
      required: true, default: 'greeting',
    },
    triggerIntent: { type: 'string', length: 200 },
    triggerKeywords: { type: 'jsonb' },
    startStepId: { type: 'uuid', reference: { table: 'lc_bot_flow_steps', field: 'id', onDelete: 'SET NULL' } },
    handOffToAgentStepId: { type: 'uuid', reference: { table: 'lc_bot_flow_steps', field: 'id', onDelete: 'SET NULL' } },
    fallbackOnUnknownEnabled: { type: 'boolean', default: true },
    aiAssistedEnabled: { type: 'boolean', default: false },
    aiSkillId: { type: 'uuid', reference: { table: 'ai_skills', field: 'id', onDelete: 'SET NULL' } },
    aiSystemPrompt: { type: 'text' },
    locale: { type: 'string', length: 10, default: 'en' },
    version: { type: 'integer', default: 1 },
    state: {
      type: 'enum', enumName: 'lc_bot_flow_state_enum',
      enum: ['draft', 'active', 'paused', 'archived'],
      required: true, default: 'draft',
    },
    timesExecuted: { type: 'integer', default: 0 },
    completionRatePct: { type: 'decimal', precision: 5, scale: 2 },
    handOffRatePct: { type: 'decimal', precision: 5, scale: 2 },
    tags: { type: 'tags' },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['flowKind', 'state'] },
  ]
}
