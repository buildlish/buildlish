import { BaseModel, Model } from '@buildlish/core'

/**
 * LcRoutingRule — declarative rule for assigning inbound conversations.
 * Evaluated in priority order. Examples: "VIP tag → senior agent",
 * "Spanish locale → Spanish team", "Order-related → ops queue",
 * "After hours → bot only".
 */
@Model({ tableName: 'lc_routing_rules', timestamps: true, softDelete: true, audit: true, multiTenant: true, acl: true })
export class LcRoutingRule extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },
    code: { type: 'string', required: true, length: 60, unique: true },
    name: { type: 'string', required: true, length: 200 },
    description: { type: 'text' },
    channelId: { type: 'uuid', reference: { table: 'lc_channels', field: 'id', onDelete: 'CASCADE' } },
    conditionKind: {
      type: 'enum', enumName: 'lc_routing_rule_condition_kind_enum',
      enum: ['always', 'tag_match', 'page_url_match', 'visitor_locale', 'visitor_country', 'business_hours', 'after_hours', 'visitor_is_vip', 'visitor_is_new', 'visitor_is_returning', 'detected_intent', 'utm_source_match', 'order_value_above', 'custom_expression'],
      required: true, default: 'always',
    },
    conditionExpression: { type: 'string', length: 1000 },
    conditionValuesJson: { type: 'jsonb' },
    actionKind: {
      type: 'enum', enumName: 'lc_routing_rule_action_kind_enum',
      enum: ['assign_to_user', 'assign_to_team', 'assign_to_queue', 'route_to_bot', 'set_priority', 'tag_conversation', 'send_canned_message', 'open_helpdesk_ticket', 'reject_close'],
      required: true, default: 'assign_to_user',
    },
    targetUserId: { type: 'uuid', reference: { table: 'users', field: 'id', onDelete: 'SET NULL' } },
    targetTeamCode: { type: 'string', length: 60 },
    targetQueueId: { type: 'uuid', reference: { table: 'helpdesk_queues', field: 'id', onDelete: 'SET NULL' } },
    targetBotFlowId: { type: 'uuid', reference: { table: 'lc_bot_flows', field: 'id', onDelete: 'SET NULL' } },
    targetPriority: {
      type: 'enum', enumName: 'lc_routing_rule_priority_enum',
      enum: ['low', 'normal', 'high', 'urgent'],
    },
    cannedResponseId: { type: 'uuid', reference: { table: 'helpdesk_canned_responses', field: 'id', onDelete: 'SET NULL' } },
    appliedTagsJson: { type: 'jsonb' },
    stopFurtherRules: { type: 'boolean', default: true },
    priority: { type: 'integer', default: 100 },
    timesTriggered: { type: 'integer', default: 0 },
    isActive: { type: 'boolean', default: true },
  }
  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['channelId', 'isActive', 'priority'] },
  ]
}
