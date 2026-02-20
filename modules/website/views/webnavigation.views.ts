export const webnavigationViews = [
  {
    id: 'webnavigation.list', name: 'Navigation', model: 'WebNavigation', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webnavigation.list', name: 'Navigation', type: 'list', model: 'WebNavigation',
      fields: {
        name: { type: 'string', string: 'Name' },
        label: { type: 'string', string: 'Label' },
        url: { type: 'string', string: 'URL' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        navType: { type: 'enum', string: 'Type' },
        sortOrder: { type: 'integer', string: 'Order' },
        isActive: { type: 'boolean', string: 'Active' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'header', name: 'Header Nav', domain: [['navType','=','header']] },
        { id: 'footer', name: 'Footer Nav', domain: [['navType','=','footer']] },
        { id: 'all', name: 'All', domain: [], default: true },
      ],
      orderBy: ['navType', 'sortOrder'], limit: 20,
    }
  },
  {
    id: 'webnavigation.form', name: 'Navigation Item', model: 'WebNavigation', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webnavigation.form', name: 'Navigation Item', type: 'form', model: 'WebNavigation', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        label: { type: 'string', string: 'Display Label', required: true },
        url: { type: 'string', string: 'URL' },
        projectId: { type: 'many2one', string: 'Project', required: true, relation: 'web_projects' },
        navType: { type: 'enum', string: 'Navigation Type', required: true },
        target: { type: 'enum', string: 'Open In' },
        parent_id: { type: 'many2one', string: 'Parent Item', relation: 'web_navigations' },
        sortOrder: { type: 'integer', string: 'Sort Order' },
        icon: { type: 'string', string: 'Icon' },
        isActive: { type: 'boolean', string: 'Active' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'label', 'projectId', 'navType', 'isActive', 'sortOrder'] }
        ],
        tabs: [
          { name: 'Link', groups: [
            { columns: 2, fields: ['url', 'target', 'icon'] },
          ]},
          { name: 'Hierarchy', groups: [
            { columns: 2, fields: ['parent_id', 'companyId'] },
          ]},
        ],
      },
    }
  },
]
