export const webdomainViews = [
  {
    id: 'webdomain.list', name: 'Domains', model: 'WebDomain', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webdomain.list', name: 'Domains', type: 'list', model: 'WebDomain',
      fields: {
        domain: { type: 'string', string: 'Domain' },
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
        companyId: { type: 'many2one', string: 'Company', required: true, relation: 'companies' },
        homepageId: { type: 'many2one', string: 'Homepage', relation: 'web_pages' },
        themeId: { type: 'many2one', string: 'Default Theme', relation: 'web_themes' },
        sslEnabled: { type: 'boolean', string: 'SSL Enabled' },
        isActive: { type: 'boolean', string: 'Active' },
        isPrimary: { type: 'boolean', string: 'Primary Domain' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['domain', 'companyId', 'isActive', 'isPrimary'] }
        ],
        tabs: [
          { name: 'Settings', groups: [
            { string: 'Website', columns: 2, fields: ['homepageId', 'themeId'] },
            { string: 'Security', columns: 2, fields: ['sslEnabled'] },
          ]},
        ],
      },
    }
  },
]
