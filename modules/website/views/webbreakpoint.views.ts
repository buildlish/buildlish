export const webbreakpointViews = [
  {
    id: 'webbreakpoint.list', name: 'Breakpoints', model: 'WebBreakpoint', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webbreakpoint.list', name: 'Breakpoints', type: 'list', model: 'WebBreakpoint',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        minWidth: { type: 'integer', string: 'Min Width (px)' },
        maxWidth: { type: 'integer', string: 'Max Width (px)' },
        sortOrder: { type: 'integer', string: 'Order' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        isSystem: { type: 'boolean', string: 'System' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['sortOrder', 'minWidth'], limit: 20,
    }
  },
  {
    id: 'webbreakpoint.form', name: 'Breakpoint', model: 'WebBreakpoint', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webbreakpoint.form', name: 'Breakpoint', type: 'form', model: 'WebBreakpoint', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        minWidth: { type: 'integer', string: 'Min Width (px)' },
        maxWidth: { type: 'integer', string: 'Max Width (px)' },
        sortOrder: { type: 'integer', string: 'Sort Order' },
        icon: { type: 'string', string: 'Icon' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        isSystem: { type: 'boolean', string: 'System Breakpoint' },
        status: { type: 'enum', string: 'Status' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'minWidth', 'maxWidth', 'sortOrder', 'icon'] }
        ],
        tabs: [
          { name: 'General', groups: [
            { string: 'Scope', columns: 2, fields: ['projectId', 'companyId', 'isSystem', 'status'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
