export const websymbolViews = [
  {
    id: 'websymbol.list', name: 'Symbols', model: 'WebSymbol', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'websymbol.list', name: 'Symbols', type: 'list', model: 'WebSymbol',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        symbolType: { type: 'enum', string: 'Type', widget: 'badge' },
        category: { type: 'string', string: 'Category' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        isSystem: { type: 'boolean', string: 'System' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'sections', name: 'Sections', domain: [['symbolType','=','section']] },
        { id: 'components', name: 'Components', domain: [['symbolType','=','component']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['symbolType', 'name'], limit: 20,
    }
  },
  {
    id: 'websymbol.form', name: 'Symbol', model: 'WebSymbol', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'websymbol.form', name: 'Symbol', type: 'form', model: 'WebSymbol', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        description: { type: 'text', string: 'Description' },
        symbolType: { type: 'enum', string: 'Symbol Type', required: true },
        category: { type: 'string', string: 'Category' },
        thumbnail: { type: 'string', string: 'Thumbnail URL' },
        status: { type: 'enum', string: 'Status' },
        isSystem: { type: 'boolean', string: 'System Symbol' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        rootNodeId: { type: 'string', string: 'Root Node ID' },
        propsSchema: { type: 'jsonb', string: 'Props Schema' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'symbolType', 'category', 'status', 'isSystem'] }
        ],
        tabs: [
          { name: 'General', groups: [
            { string: 'Details', columns: 1, fields: ['description'] },
            { string: 'Preview', columns: 2, fields: ['thumbnail', 'projectId', 'companyId'] },
          ]},
          { name: 'Props', groups: [
            { string: 'Typed Prop Schema', columns: 1, fields: ['propsSchema'] },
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
