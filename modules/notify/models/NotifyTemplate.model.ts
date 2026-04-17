import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'notify_templates',
  timestamps: true,
  softDelete: true,
  audit: true,
  multiTenant: false,
  acl: false,
})
export class NotifyTemplate extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    code: { type: 'string', required: true, length: 100, unique: true },
    name: { type: 'string', required: true, length: 200 },

    // Template content — supports {{variable}} interpolation
    subject: { type: 'string', length: 500 },
    body: { type: 'text' },

    // Which channels this template sends to
    channels: { type: 'json' }, // ['in_app', 'email', 'sms', 'push']

    // Organization
    module: { type: 'string', length: 100 },
    category: { type: 'string', length: 100 }, // 'system', 'crm', 'sales', etc.

    // Extra config (reply-to, priority, from override, etc.)
    metadata: { type: 'json' },

    active: { type: 'boolean', default: true },
  }

  static indexes = [
    { columns: ['code'], unique: true },
    { columns: ['module'] },
    { columns: ['category'] },
    { columns: ['active'] },
  ]
}
