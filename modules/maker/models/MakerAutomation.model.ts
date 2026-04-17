import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'maker_automations',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class MakerAutomation extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },

    // Target model's table name
    model: { type: 'string', required: true, length: 100 },

    trigger: {
      type: 'enum',
      enumName: 'maker_automation_trigger_enum',
      enum: ['on_create', 'on_update', 'on_delete', 'on_time', 'on_field_change'],
      required: true,
    },

    // For on_field_change — which fields to watch
    triggerFields: { type: 'jsonb' },

    // Domain expression — when to fire
    conditionDomain: { type: 'jsonb' },

    // Array of action objects:
    // { type: 'update_field', field, value }
    // { type: 'create_record', model, data }
    // { type: 'send_notification', template, recipients }
    // { type: 'webhook', url, method, body }
    // { type: 'execute_action', model, method, ids }
    actions: { type: 'jsonb', required: true },

    // For on_time trigger
    cronExpression: { type: 'string', length: 100 },

    isActive: { type: 'boolean', default: true },
    sequence: { type: 'integer', default: 10 },

    metadata: { type: 'jsonb' },
    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    deletedAt: { type: 'timestamptz' },
    createdBy: { type: 'uuid' },
    updatedBy: { type: 'uuid' },
  }

  static indexes = [
    { columns: ['model'] },
    { columns: ['trigger'] },
    { columns: ['isActive'] },
  ]
}
