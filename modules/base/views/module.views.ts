export const moduleViews = [
  {
    id: 'module.list', name: 'Modules', model: 'Module', type: 'list', module: 'apps', is_default: true,
    definition: {
      id: 'module.list', name: 'Modules', type: 'list', model: 'Module',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        version: { type: 'string', string: 'Version' },
        type: { type: 'selection', string: 'Type', widget: 'badge', selection: [['system','System'],['application','Application'],['addon','Addon']] },
        status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['available','Available'],['installed','Installed'],['disabled','Disabled'],['updating','Updating']] },
        category: { type: 'string', string: 'Category' },
        author: { type: 'string', string: 'Author' },
        isActive: { type: 'boolean', string: 'Active' },
        isSystem: { type: 'boolean', string: 'System' },
      },
      search: true, create: false, edit: true, delete: false, limit: 50,
      filters: [
        { id: 'installed', name: 'Installed', domain: [['status','=','installed']], default: true },
        { id: 'available', name: 'Available', domain: [['status','=','available']] },
        { id: 'disabled', name: 'Disabled', domain: [['status','=','disabled']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['name'],
    }
  },
  {
    id: 'module.form', name: 'Module', model: 'Module', type: 'form', module: 'apps', is_default: true,
    definition: {
      id: 'module.form', name: 'Module', type: 'form', model: 'Module', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        version: { type: 'string', string: 'Version', required: true },
        description: { type: 'text', string: 'Description' },
        type: { type: 'selection', string: 'Type', selection: [['system','System'],['application','Application'],['addon','Addon']] },
        status: { type: 'selection', string: 'Status', selection: [['available','Available'],['installed','Installed'],['disabled','Disabled'],['updating','Updating']] },
        category: { type: 'string', string: 'Category' },
        author: { type: 'string', string: 'Author' },
        path: { type: 'string', string: 'Path' },
        isActive: { type: 'boolean', string: 'Active' },
        isSystem: { type: 'boolean', string: 'System' },
        license: { type: 'string', string: 'License' },
        homepage: { type: 'url', string: 'Homepage' },
        repository: { type: 'url', string: 'Repository' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'version', 'type', 'status', 'isActive'] }
        ],
        tabs: [
          { name: 'Details', groups: [
            { string: 'Info', columns: 2, fields: ['category', 'author', 'path', 'isSystem'] },
            { columns: 1, fields: ['description'] },
          ]},
          { name: 'Links', groups: [
            { columns: 2, fields: ['license', 'homepage', 'repository'] },
          ]},
        ],
      },
    }
  },
  {
    id: 'module.kanban', name: 'Modules Kanban', model: 'Module', type: 'kanban', module: 'apps', is_default: false,
    definition: {
      id: 'module.kanban', name: 'Modules Kanban', type: 'kanban', model: 'Module',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        version: { type: 'string', string: 'Version' },
        status: { type: 'selection', string: 'Status', selection: [['available','Available'],['installed','Installed'],['disabled','Disabled'],['updating','Updating']] },
        category: { type: 'string', string: 'Category' },
        author: { type: 'string', string: 'Author' },
        isActive: { type: 'boolean', string: 'Active' },
      },
      groupBy: 'status',
      cardFields: ['name', 'version', 'category', 'author'],
    }
  },
]
