export const webdomainViews = [
  {
    id: 'webdomain.list', name: 'Domains', model: 'WebDomain', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webdomain.list', name: 'Domains', type: 'list', model: 'WebDomain',
      fields: {
        domain: { type: 'string', string: 'Domain' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        sslEnabled: { type: 'boolean', string: 'SSL' },
        isPrimary: { type: 'boolean', string: 'Primary' },
        isActive: { type: 'boolean', string: 'Active' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['isActive','=',true]], default: true },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['domain'], limit: 20,
    }
  },
  {
    id: 'webdomain.form', name: 'Domain', model: 'WebDomain', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webdomain.form', name: 'Domain', type: 'form', model: 'WebDomain', edit: true,
      fields: {
        domain: { type: 'string', string: 'Domain Name', required: true },
        projectId: { type: 'many2one', string: 'Project', required: true, relation: 'web_projects' },
        companyId: { type: 'many2one', string: 'Company', required: true, relation: 'companies' },
        sslEnabled: { type: 'boolean', string: 'SSL Enabled' },
        isActive: { type: 'boolean', string: 'Active' },
        isPrimary: { type: 'boolean', string: 'Primary Domain' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['domain', 'projectId', 'companyId', 'isActive', 'isPrimary'] }
        ],
        tabs: [
          { name: 'Settings', groups: [
            { string: 'Security', columns: 2, fields: ['sslEnabled'] },
          ]},
        ],
      },
    }
  },
]
