export const webdatasourceViews = [
  {
    id: 'webdatasource.list', name: 'Data Sources', model: 'WebDataSource', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webdatasource.list', name: 'Data Sources', type: 'list', model: 'WebDataSource',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        sourceType: { type: 'enum', string: 'Type', widget: 'badge' },
        modelName: { type: 'string', string: 'Model' },
        accessLevel: { type: 'enum', string: 'Access' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'model', name: 'Model Sources', domain: [['sourceType','=','model']] },
        { id: 'rest', name: 'REST', domain: [['sourceType','=','rest']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['name'], limit: 50,
    }
  },
  {
    id: 'webdatasource.form', name: 'Data Source', model: 'WebDataSource', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webdatasource.form', name: 'Data Source', type: 'form', model: 'WebDataSource', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        description: { type: 'text', string: 'Description' },
        sourceType: { type: 'enum', string: 'Source Type', required: true },
        modelName: { type: 'string', string: 'Model Name' },
        endpoint: { type: 'string', string: 'Endpoint URL' },
        query: { type: 'jsonb', string: 'Query / Filter' },
        select: { type: 'jsonb', string: 'Select Fields' },
        orderBy: { type: 'jsonb', string: 'Order By' },
        limit: { type: 'integer', string: 'Limit' },
        variables: { type: 'jsonb', string: 'Variables' },
        cacheTtl: { type: 'integer', string: 'Cache TTL (s)' },
        accessLevel: { type: 'enum', string: 'Access Level' },
        status: { type: 'enum', string: 'Status' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'sourceType', 'accessLevel', 'status'] }
        ],
        tabs: [
          { name: 'Source', groups: [
            { string: 'Model', columns: 1, fields: ['modelName'] },
            { string: 'Endpoint', columns: 1, fields: ['endpoint'] },
            { string: 'About', columns: 1, fields: ['description'] },
          ]},
          { name: 'Query', groups: [
            { string: 'Filter / Body', columns: 1, fields: ['query'] },
            { string: 'Projection', columns: 1, fields: ['select'] },
            { string: 'Order & Limit', columns: 2, fields: ['orderBy', 'limit'] },
            { string: 'Variables', columns: 1, fields: ['variables'] },
          ]},
          { name: 'Caching', groups: [
            { string: 'Cache', columns: 2, fields: ['cacheTtl'] },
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
