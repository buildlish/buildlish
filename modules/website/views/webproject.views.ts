export const webprojectViews = [
  {
    id: 'webproject.list', name: 'Projects', model: 'WebProject', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webproject.list', name: 'Projects', type: 'list', model: 'WebProject',
      fields: {
        name: { type: 'string', string: 'Name' },
        slug: { type: 'string', string: 'Slug' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['name'], limit: 20,
    }
  },
  {
    id: 'webproject.form', name: 'Project', model: 'WebProject', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webproject.form', name: 'Project', type: 'form', model: 'WebProject', edit: true,
      fields: {
        name: { type: 'string', string: 'Project Name', required: true },
        slug: { type: 'string', string: 'URL Slug', required: true },
        status: { type: 'enum', string: 'Status', required: true },
        description: { type: 'text', string: 'Description' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        logoUrl: { type: 'string', string: 'Logo URL' },
        faviconUrl: { type: 'string', string: 'Favicon URL' },
        defaultThemeId: { type: 'many2one', string: 'Default Theme', relation: 'web_themes' },
        homepageId: { type: 'many2one', string: 'Homepage', relation: 'web_pages' },
        defaultHeaderNavId: { type: 'many2one', string: 'Header Navigation', relation: 'web_navigations' },
        defaultFooterNavId: { type: 'many2one', string: 'Footer Navigation', relation: 'web_navigations' },
        websiteUrl: { type: 'string', widget: 'website_link', string: 'Website URL', placeholder: 'http://localhost:4000' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'slug', 'status', 'websiteUrl'] }
        ],
        tabs: [
          { name: 'General', groups: [
            { columns: 1, fields: ['description'] },
            { string: 'Branding', columns: 2, fields: ['logoUrl', 'faviconUrl'] },
          ]},
          { name: 'Defaults', groups: [
            { string: 'Theme & Navigation', columns: 2, fields: ['defaultThemeId', 'homepageId', 'defaultHeaderNavId', 'defaultFooterNavId'] },
          ]},
        ],
      },
    }
  },
]
