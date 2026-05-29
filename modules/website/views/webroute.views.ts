export const webrouteViews = [
  {
    id: 'webroute.list', name: 'Routes', model: 'WebRoute', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webroute.list', name: 'Routes', type: 'list', model: 'WebRoute',
      fields: {
        path: { type: 'string', string: 'Path' },
        method: { type: 'enum', string: 'Method' },
        routeType: { type: 'enum', string: 'Type', widget: 'badge' },
        pageId: { type: 'many2one', string: 'Page', relation: 'web_pages' },
        collectionModel: { type: 'string', string: 'Collection' },
        layoutId: { type: 'many2one', string: 'Layout', relation: 'web_layouts' },
        caching: { type: 'string', string: 'Cache' },
        specificity: { type: 'integer', string: 'Priority' },
        isActive: { type: 'boolean', string: 'Active' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['isActive','=',true]], default: true },
        { id: 'pages', name: 'Pages', domain: [['routeType','=','page']] },
        { id: 'collections', name: 'Collections', domain: [['routeType','=','collection']] },
        { id: 'redirects', name: 'Redirects', domain: [['routeType','=','redirect']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['specificity DESC', 'path'], limit: 50,
    }
  },
  {
    id: 'webroute.form', name: 'Route', model: 'WebRoute', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webroute.form', name: 'Route', type: 'form', model: 'WebRoute', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        path: { type: 'string', string: 'URL Path', required: true },
        method: { type: 'enum', string: 'HTTP Method' },
        routeType: { type: 'enum', string: 'Route Type', required: true },
        pageId: { type: 'many2one', string: 'Target Page', relation: 'web_pages' },
        collectionModel: { type: 'string', string: 'Collection Model' },
        collectionSlugField: { type: 'string', string: 'Slug Field' },
        collectionFilter: { type: 'jsonb', string: 'Collection Filter' },
        target: { type: 'string', string: 'Redirect/Rewrite Target' },
        statusCode: { type: 'integer', string: 'HTTP Status' },
        layoutId: { type: 'many2one', string: 'Layout', relation: 'web_layouts' },
        specificity: { type: 'integer', string: 'Priority' },
        middleware: { type: 'jsonb', string: 'Middleware' },
        caching: { type: 'string', string: 'Cache Strategy' },
        cacheTtl: { type: 'integer', string: 'Cache TTL (s)' },
        isActive: { type: 'boolean', string: 'Active' },
        projectId: { type: 'many2one', string: 'Project', required: true, relation: 'web_projects' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'path', 'method', 'routeType', 'specificity', 'isActive'] }
        ],
        tabs: [
          { name: 'Target', groups: [
            { string: 'Page', columns: 2, fields: ['pageId', 'layoutId'] },
            { string: 'Collection', columns: 1, fields: ['collectionModel', 'collectionSlugField', 'collectionFilter'] },
            { string: 'Redirect / Rewrite', columns: 2, fields: ['target', 'statusCode'] },
          ]},
          { name: 'Caching', groups: [
            { string: 'Strategy', columns: 2, fields: ['caching', 'cacheTtl'] },
          ]},
          { name: 'Pipeline', groups: [
            { string: 'Middleware', columns: 1, fields: ['middleware'] },
          ]},
          { name: 'Scope', groups: [
            { string: 'Ownership', columns: 2, fields: ['projectId', 'companyId'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
