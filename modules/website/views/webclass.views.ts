export const webclassViews = [
  {
    id: 'webclass.list', name: 'CSS Classes', model: 'WebClass', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webclass.list', name: 'CSS Classes', type: 'list', model: 'WebClass',
      fields: {
        name: { type: 'string', string: 'Name' },
        parentClassId: { type: 'many2one', string: 'Inherits From', relation: 'web_classes' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        isSystem: { type: 'boolean', string: 'System' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'system', name: 'System', domain: [['isSystem','=',true]] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['name'], limit: 50,
    }
  },
  {
    id: 'webclass.form', name: 'CSS Class', model: 'WebClass', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webclass.form', name: 'CSS Class', type: 'form', model: 'WebClass', edit: true,
      fields: {
        name: { type: 'string', string: 'Class Name', required: true },
        description: { type: 'text', string: 'Description' },
        styles: { type: 'jsonb', string: 'Styles' },
        parentClassId: { type: 'many2one', string: 'Inherits From', relation: 'web_classes' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        status: { type: 'enum', string: 'Status' },
        isSystem: { type: 'boolean', string: 'System Class' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'parentClassId', 'projectId', 'status', 'isSystem'] }
        ],
        tabs: [
          { name: 'Styles', groups: [
            { string: 'Per-Breakpoint Styles', columns: 1, fields: ['styles'] },
          ]},
          { name: 'General', groups: [
            { string: 'About', columns: 1, fields: ['description'] },
            { string: 'Scope', columns: 2, fields: ['companyId'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
