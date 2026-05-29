export const moduleViews = [
  {
    id: 'module.list', name: 'Modules', model: 'Module', type: 'list', module: 'apps', is_default: true,
    definition: {
      id: 'module.list', name: 'Modules', type: 'list', model: 'Module',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        version: { type: 'string', string: 'Version' },
        type: { type: 'enum', string: 'Type', widget: 'badge' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        application: { type: 'boolean', string: 'App' },
        extends: { type: 'jsonb', string: 'Extends' },
        category: { type: 'string', string: 'Category' },
        author: { type: 'string', string: 'Author' },
        isActive: { type: 'boolean', string: 'Active' },
        isSystem: { type: 'boolean', string: 'System' },
      },
      search: true, create: false, edit: true, delete: false, limit: 50,
      filters: [
        { id: 'installed', name: 'Installed', domain: [['status','=','installed']], default: true },
        { id: 'available', name: 'Available', domain: [['status','=','available']] },
        { id: 'missing', name: 'Missing on Disk', domain: [['status','=','missing']] },
        { id: 'disabled', name: 'Disabled', domain: [['status','=','disabled']] },
        { id: 'apps', name: 'Apps', domain: [['application','=',true],['status','=','installed']] },
        { id: 'extensions', name: 'Extensions', domain: [['application','=',false],['extends','!=',null],['isSystem','=',false]] },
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
        type: { type: 'enum', string: 'Type' },
        status: { type: 'enum', string: 'Status' },
        application: { type: 'boolean', string: 'App (shows in launcher)' },
        extends: { type: 'jsonb', string: 'Extends apps' },
        installedTables: { type: 'jsonb', string: 'Installed tables' },
        dependencies: { type: 'jsonb', string: 'Dependencies' },
        category: { type: 'string', string: 'Category' },
        author: { type: 'string', string: 'Author' },
        path: { type: 'string', string: 'Path' },
        isActive: { type: 'boolean', string: 'Active' },
        isSystem: { type: 'boolean', string: 'System' },
        lastSeenAt: { type: 'datetime', string: 'Last seen on disk' },
        license: { type: 'string', string: 'License' },
        homepage: { type: 'url', string: 'Homepage' },
        repository: { type: 'url', string: 'Repository' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'version', 'type', 'status', 'isActive', 'application'] }
        ],
        tabs: [
          { name: 'Details', groups: [
            { string: 'Info', columns: 2, fields: ['category', 'author', 'path', 'isSystem', 'lastSeenAt'] },
            { columns: 1, fields: ['description'] },
          ]},
          { name: 'Relations', groups: [
            { string: 'Inheritance', columns: 1, fields: ['extends'] },
            { string: 'Dependencies', columns: 1, fields: ['dependencies'] },
            { string: 'Owned tables', columns: 1, fields: ['installedTables'] },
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
        status: { type: 'enum', string: 'Status' },
        category: { type: 'string', string: 'Category' },
        author: { type: 'string', string: 'Author' },
        isActive: { type: 'boolean', string: 'Active' },
      },
      groupBy: 'status',
      cardFields: ['name', 'version', 'category', 'author'],
    }
  },
]
