export const makerCustomizationViews = [
  {
    id: 'makercustomization.list', name: 'Customizations', model: 'MakerCustomization', type: 'list', module: 'maker', is_default: true,
    definition: {
      id: 'makercustomization.list', name: 'Customizations', type: 'list', model: 'MakerCustomization',
      fields: {
        targetType: { type: 'enum', string: 'Type', widget: 'badge' },
        targetRef: { type: 'string', string: 'Target' },
        model: { type: 'string', string: 'Model' },
        description: { type: 'text', string: 'Description' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        createdAt: { type: 'datetime', string: 'Date' },
      },
      search: true, create: false, edit: false, delete: false,
      filters: [
        { id: 'active', name: 'Active', domain: [['status', '=', 'active']], default: true },
        { id: 'reverted', name: 'Reverted', domain: [['status', '=', 'reverted']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['createdAt'], limit: 50,
    }
  },
  {
    id: 'makercustomization.form', name: 'Customization', model: 'MakerCustomization', type: 'form', module: 'maker', is_default: true,
    definition: {
      id: 'makercustomization.form', name: 'Customization', type: 'form', model: 'MakerCustomization', edit: false,
      fields: {
        targetType: { type: 'enum', string: 'Target Type' },
        targetRef: { type: 'string', string: 'Target Reference' },
        model: { type: 'string', string: 'Model' },
        viewType: { type: 'string', string: 'View Type' },
        description: { type: 'text', string: 'Description' },
        status: { type: 'enum', string: 'Status' },
        operations: { type: 'jsonb', string: 'Operations', widget: 'json' },
        previousState: { type: 'jsonb', string: 'Previous State', widget: 'json' },
        metadata: { type: 'jsonb', string: 'Metadata', widget: 'json' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['targetType', 'targetRef', 'model', 'viewType', 'status'] }
        ],
        tabs: [
          { name: 'Details', groups: [
            { columns: 1, fields: ['description'] },
            { string: 'Operations', columns: 1, fields: ['operations'] },
          ]},
          { name: 'Previous State', groups: [
            { columns: 1, fields: ['previousState'] },
          ]},
          { name: 'Advanced', groups: [
            { columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
