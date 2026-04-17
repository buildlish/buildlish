export const templateViews = [
  {
    id: 'buildertemplate.list', name: 'Prompt Templates', model: 'BuilderTemplate', type: 'list', module: 'builder', is_default: true,
    definition: {
      id: 'buildertemplate.list', name: 'Prompt Templates', type: 'list', model: 'BuilderTemplate',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        type: { type: 'enum', string: 'Type', widget: 'badge' },
        isSystem: { type: 'boolean', string: 'System' },
        isActive: { type: 'boolean', string: 'Active' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['isActive', '=', true]], default: true },
        { id: 'system', name: 'System', domain: [['isSystem', '=', true]] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['sequence'], limit: 20,
    }
  },
  {
    id: 'buildertemplate.form', name: 'Prompt Template', model: 'BuilderTemplate', type: 'form', module: 'builder', is_default: true,
    definition: {
      id: 'buildertemplate.form', name: 'Prompt Template', type: 'form', model: 'BuilderTemplate', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        type: { type: 'enum', string: 'Type', required: true },
        prompt: { type: 'text', string: 'Prompt', required: true },
        variables: { type: 'json', string: 'Variables' },
        contextRules: { type: 'json', string: 'Context Rules' },
        isSystem: { type: 'boolean', string: 'System Template' },
        isActive: { type: 'boolean', string: 'Active' },
        sequence: { type: 'integer', string: 'Sequence' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'type', 'isSystem', 'isActive', 'sequence'] }
        ],
        tabs: [
          { name: 'Prompt', groups: [
            { columns: 1, fields: ['prompt'] },
          ]},
          { name: 'Configuration', groups: [
            { string: 'Variables', columns: 1, fields: ['variables'] },
            { string: 'Context Rules', columns: 1, fields: ['contextRules'] },
          ]},
        ],
      },
    }
  },
]
