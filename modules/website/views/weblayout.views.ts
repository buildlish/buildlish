export const weblayoutViews = [
  {
    id: 'weblayout.list', name: 'Layouts', model: 'WebLayout', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'weblayout.list', name: 'Layouts', type: 'list', model: 'WebLayout',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        parentLayoutId: { type: 'many2one', string: 'Parent Layout', relation: 'web_layouts' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        isDefault: { type: 'boolean', string: 'Default' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['name'], limit: 50,
    }
  },
  {
    id: 'weblayout.form', name: 'Layout', model: 'WebLayout', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'weblayout.form', name: 'Layout', type: 'form', model: 'WebLayout', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        description: { type: 'text', string: 'Description' },
        rootNodeId: { type: 'string', string: 'Root Node ID' },
        parentLayoutId: { type: 'many2one', string: 'Parent Layout', relation: 'web_layouts' },
        isDefault: { type: 'boolean', string: 'Default Layout' },
        isSystem: { type: 'boolean', string: 'System Layout' },
        status: { type: 'enum', string: 'Status' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'parentLayoutId', 'isDefault', 'status'] }
        ],
        tabs: [
          { name: 'General', groups: [
            { string: 'Description', columns: 1, fields: ['description'] },
            { string: 'Scope', columns: 2, fields: ['projectId', 'companyId', 'isSystem'] },
          ]},
          { name: 'Tree', groups: [
            { string: 'Root Node', columns: 1, fields: ['rootNodeId'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
