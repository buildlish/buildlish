import { BaseModel, Model } from '@buildlish/core'

/**
 * WebFunnelStep — one step in a WebFunnel.
 *
 * Each step points to a WebPage (the actual UI) and declares the
 * transition logic (which step to go to on submit / on goal / on abandon).
 */
@Model({
  tableName: 'web_funnel_steps',
  timestamps: true,
  softDelete: false,
  audit: false,
  multiTenant: false
})
export class WebFunnelStep extends BaseModel {
  static schema = {
    id: { type: 'uuid', primary: true, default: 'gen_random_uuid()' },

    name: { type: 'string', required: true, length: 200 },

    funnelId: {
      type: 'uuid',
      required: true,
      reference: { table: 'web_funnels', field: 'id', onDelete: 'CASCADE' }
    },

    pageId: {
      type: 'uuid',
      reference: { table: 'web_pages', field: 'id', onDelete: 'SET NULL' }
    },

    stepType: {
      type: 'enum',
      enumName: 'web_funnel_step_type_enum',
      enum: ['optin', 'sales', 'checkout', 'upsell', 'downsell', 'thank_you', 'webinar', 'survey', 'custom'],
      default: 'optin'
    },

    sortOrder: { type: 'integer', default: 0 },

    // Where to go on goal-met / abandon. Step id or special 'next' / 'exit'.
    onSuccess: { type: 'string', length: 200 },
    onSkip: { type: 'string', length: 200 },
    onAbandon: { type: 'string', length: 200 },

    // Optional variant weight inside an A/B split
    weight: { type: 'integer', default: 100 },

    isActive: { type: 'boolean', default: true },

    metadata: { type: 'jsonb' },

    createdAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' },
    updatedAt: { type: 'timestamptz', default: 'CURRENT_TIMESTAMP' }
  }

  static relations = {
    funnel: { type: 'belongsTo', model: 'WebFunnel', foreignKey: 'funnelId' },
    page: { type: 'belongsTo', model: 'WebPage', foreignKey: 'pageId' }
  }

  static indexes = [
    { columns: ['funnelId'] },
    { columns: ['pageId'] },
    { columns: ['stepType'] },
    { columns: ['funnelId', 'sortOrder'] }
  ]
}
