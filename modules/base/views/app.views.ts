export const appViews = [
  {
    id: 'app.list', name: 'Apps', model: 'App', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'app.list', name: 'Apps', type: 'list', model: 'App',
      fields: {
        icon: { type: 'string', string: 'Icon' },
        code: { type: 'string', string: 'Code' },
        name: { type: 'string', string: 'Name' },
        category: { type: 'string', string: 'Category' },
        module: { type: 'string', string: 'Module' },
        sequence: { type: 'integer', string: 'Sequence' },
        status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive']] },
      },
      search: true, create: true, edit: true, delete: true, limit: 50,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['sequence'],
    }
  },
  {
    id: 'app.form', name: 'App', model: 'App', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'app.form', name: 'App', type: 'form', model: 'App', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        description: { type: 'text', string: 'Description' },
        icon: { type: 'string', string: 'Icon' },
        color: { type: 'string', string: 'Color' },
        category: { type: 'string', string: 'Category' },
        module: { type: 'string', string: 'Module', required: true },
        sequence: { type: 'integer', string: 'Sequence' },
        status: { type: 'selection', string: 'Status', selection: [['active','Active'],['inactive','Inactive']] },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'icon', 'color', 'category', 'status'] }
        ],
        tabs: [
          { name: 'Details', groups: [
            { columns: 2, fields: ['module', 'sequence'] },
            { columns: 1, fields: ['description'] },
          ]},
        ],
      },
    }
  },
]
