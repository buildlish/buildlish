import { BaseModel, Model } from '@buildlish/core'

/**
 * WebAutomation — an event-triggered workflow (GoHighLevel-style automation).
 *
 * Triggers fire on lifecycle events (form submitted, page viewed, cart
 * abandoned, order created, schedule). Actions invoke ERP `Action` records,
 * send messages, update records, branch, delay, or call webhooks.
 *
 * Phase 2 ships the model + UI; Phase 5 ships the execution engine that
 * subscribes to the event bus and walks the action graph.
 */
@Model({
  tableName: 'web_automations',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebAutomation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },
    code: { type: 'string', required: true, length: 100 },
    description: { type: 'text' },

    triggerType: {
      type: 'enum',
      enumName: 'web_automation_trigger_enum',
      enum: ['form_submitted', 'page_viewed', 'cart_abandoned', 'order_created', 'order_paid', 'lead_captured', 'tag_applied', 'schedule', 'webhook', 'model_event', 'manual'],
      default: 'form_submitted'
    },

    // Trigger config — shape depends on triggerType
    // form_submitted: { formId } | page_viewed: { path, threshold } | model_event: { model, event } …
    triggerConfig: { type: 'jsonb' },

    // Action graph — array of { id, type, config, next, branches }
    // type ∈ 'send_email' | 'send_sms' | 'call_action' | 'update_record' | 'create_record' |
    //        'wait' | 'webhook' | 'branch' | 'add_tag' | 'remove_tag' | 'enroll_in_funnel'
    actions: { type: 'jsonb' },

    // Run only when these conditions evaluate true
    conditions: { type: 'jsonb' },

    isActive: { type: 'boolean', default: true },

    // Stats — running counters; periodically flushed
    runCount: { type: 'integer', default: 0 },
    errorCount: { type: 'integer', default: 0 },
    lastRunAt: { type: 'timestamptz' },

    projectId: {
      type: 'uuid',
      reference: { table: 'web_projects', field: 'id', onDelete: 'CASCADE' }
    },

    companyId: {
      type: 'uuid',
      reference: { table: 'companies', field: 'id', onDelete: 'SET NULL' }
    },

    status: {
      type: 'enum',
      enumName: 'web_automation_status_enum',
      enum: ['draft', 'active', 'paused', 'archived'],
      default: 'draft'
    },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    project: { type: 'belongsTo', model: 'WebProject', foreignKey: 'projectId' },
    company: { type: 'belongsTo', model: 'Company', foreignKey: 'companyId' }
  }

  static indexes = [
    { columns: ['code'] },
    { columns: ['triggerType'] },
    { columns: ['projectId'] },
    { columns: ['status'] },
    { columns: ['isActive'] },
    { columns: ['projectId', 'code'], unique: true }
  ]
}
