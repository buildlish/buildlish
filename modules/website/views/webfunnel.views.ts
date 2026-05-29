export const webfunnelViews = [
  {
    id: 'webfunnel.list', name: 'Funnels', model: 'WebFunnel', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webfunnel.list', name: 'Funnels', type: 'list', model: 'WebFunnel',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        funnelType: { type: 'enum', string: 'Type', widget: 'badge' },
        goal: { type: 'string', string: 'Goal' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'live', name: 'Live', domain: [['status','=','live']], default: true },
        { id: 'draft', name: 'Drafts', domain: [['status','=','draft']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['name'], limit: 50,
    }
  },
  {
    id: 'webfunnel.form', name: 'Funnel', model: 'WebFunnel', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webfunnel.form', name: 'Funnel', type: 'form', model: 'WebFunnel', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        description: { type: 'text', string: 'Description' },
        funnelType: { type: 'enum', string: 'Funnel Type', required: true },
        goal: { type: 'string', string: 'Goal Event' },
        variants: { type: 'jsonb', string: 'A/B Variants' },
        sessionSchema: { type: 'jsonb', string: 'Session Schema' },
        completionRedirect: { type: 'string', string: 'Completion Redirect' },
        status: { type: 'enum', string: 'Status' },
        projectId: { type: 'many2one', string: 'Project', required: true, relation: 'web_projects' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'funnelType', 'status'] }
        ],
        tabs: [
          { name: 'General', groups: [
            { string: 'About', columns: 1, fields: ['description'] },
            { string: 'Goal & Redirect', columns: 2, fields: ['goal', 'completionRedirect'] },
          ]},
          { name: 'Variants', groups: [
            { string: 'A/B Variant Config', columns: 1, fields: ['variants'] },
          ]},
          { name: 'Session', groups: [
            { string: 'Persisted Fields', columns: 1, fields: ['sessionSchema'] },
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
