import { BaseModel, Model } from '@buildlish/core'

/**
 * LcBotFlowStep — one node in a bot flow graph. Either prompts the
 * visitor (text / quick reply / form), executes a server-side action
 * (call API, create lead, look up order), or branches to another
 * step. Conditional `nextStepRulesJson` decides where to go.
 */
@Model({ tableName: 'lc_bot_flow_steps', timestamps: true, softDelete: false, audit: true, multiTenant: true, acl: true })
export class LcBotFlowStep extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    flowId: { type: 'uuid', required: true, reference: { table: 'lc_bot_flows', field: 'id', onDelete: 'CASCADE' } },
    code: { type: 'string', length: 60 },
    label: { type: 'string', required: true, length: 200 },
    sequence: { type: 'integer', required: true, default: 1 },
    stepKind: {
      type: 'enum', enumName: 'lc_bot_flow_step_kind_enum',
      enum: ['say', 'ask_text', 'ask_email', 'ask_phone', 'ask_number', 'ask_choice', 'ask_consent', 'ask_file', 'ask_rating', 'quick_replies', 'buttons', 'carousel', 'list', 'form_collect', 'condition_branch', 'api_call', 'set_variable', 'tag_visitor', 'create_lead', 'create_ticket', 'lookup_order', 'send_email', 'hand_off_to_agent', 'end_flow', 'jump_to_flow', 'ai_respond'],
      required: true, default: 'say',
    },
    promptText: { type: 'text' },
    optionsJson: { type: 'jsonb' },
    variableNameToStore: { type: 'string', length: 100 },
    validationRegex: { type: 'string', length: 500 },
    validationMessage: { type: 'string', length: 300 },
    requiredAnswer: { type: 'boolean', default: false },
    delayBeforeMs: { type: 'integer', default: 0 },
    typingIndicatorMs: { type: 'integer' },
    apiEndpointUrl: { type: 'string', length: 1000 },
    apiMethod: {
      type: 'enum', enumName: 'lc_bot_flow_step_api_method_enum',
      enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    },
    apiHeadersJson: { type: 'jsonb' },
    apiBodyTemplateJson: { type: 'jsonb' },
    nextStepId: { type: 'uuid', reference: { table: 'lc_bot_flow_steps', field: 'id', onDelete: 'SET NULL' } },
    nextStepRulesJson: { type: 'jsonb' },
    onErrorStepId: { type: 'uuid', reference: { table: 'lc_bot_flow_steps', field: 'id', onDelete: 'SET NULL' } },
    timesExecuted: { type: 'integer', default: 0 },
    dropOffCount: { type: 'integer', default: 0 },
  }
  static indexes = [
    { columns: ['flowId', 'sequence'] },
    { columns: ['flowId', 'code'] },
  ]
}
