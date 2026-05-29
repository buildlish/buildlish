export const webfunnelstepViews = [
  {
    id: 'webfunnelstep.list', name: 'Funnel Steps', model: 'WebFunnelStep', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webfunnelstep.list', name: 'Funnel Steps', type: 'list', model: 'WebFunnelStep',
      fields: {
        name: { type: 'string', string: 'Name' },
        funnelId: { type: 'many2one', string: 'Funnel', relation: 'web_funnels' },
        pageId: { type: 'many2one', string: 'Page', relation: 'web_pages' },
        stepType: { type: 'enum', string: 'Step Type', widget: 'badge' },
        sortOrder: { type: 'integer', string: 'Order' },
        weight: { type: 'integer', string: 'Weight' },
        isActive: { type: 'boolean', string: 'Active' },
      },
      search: true, create: true, edit: true, delete: true,
      orderBy: ['funnelId', 'sortOrder'], limit: 50,
    }
  },
  {
    id: 'webfunnelstep.form', name: 'Funnel Step', model: 'WebFunnelStep', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webfunnelstep.form', name: 'Funnel Step', type: 'form', model: 'WebFunnelStep', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        funnelId: { type: 'many2one', string: 'Funnel', required: true, relation: 'web_funnels' },
        pageId: { type: 'many2one', string: 'Page', relation: 'web_pages' },
        stepType: { type: 'enum', string: 'Step Type', required: true },
        sortOrder: { type: 'integer', string: 'Sort Order' },
        onSuccess: { type: 'string', string: 'On Success' },
        onSkip: { type: 'string', string: 'On Skip' },
        onAbandon: { type: 'string', string: 'On Abandon' },
        weight: { type: 'integer', string: 'Variant Weight' },
        isActive: { type: 'boolean', string: 'Active' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'funnelId', 'pageId', 'stepType', 'sortOrder', 'isActive'] }
        ],
        tabs: [
          { name: 'Transitions', groups: [
            { string: 'Where to go next', columns: 1, fields: ['onSuccess', 'onSkip', 'onAbandon'] },
          ]},
          { name: 'A/B', groups: [
            { string: 'Variant Weight', columns: 2, fields: ['weight'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
