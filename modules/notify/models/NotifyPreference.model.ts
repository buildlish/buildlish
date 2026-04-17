import { BaseModel, Model } from '@buildlish/core'

@Model({
  tableName: 'notify_preferences',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false,
  acl: false,
})
export class NotifyPreference extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    userId: {
      type: 'uuid',
      required: true,
      reference: { table: 'users', field: 'id', onDelete: 'CASCADE' },
    },

    // Category of notifications (e.g., 'system', 'crm', 'sales', 'hr')
    category: { type: 'string', required: true, length: 100 },

    // Per-channel opt-in/out
    channelInApp: { type: 'boolean', default: true },
    channelEmail: { type: 'boolean', default: true },
    channelSms: { type: 'boolean', default: false },
    channelPush: { type: 'boolean', default: false },
  }

  static indexes = [
    { columns: ['userId', 'category'], unique: true, name: 'idx_notify_pref_user_cat' },
    { columns: ['userId'] },
  ]
}
