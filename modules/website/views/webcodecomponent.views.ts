export const webcodecomponentViews = [
  {
    id: 'webcodecomponent.list', name: 'Code Components', model: 'WebCodeComponent', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webcodecomponent.list', name: 'Code Components', type: 'list', model: 'WebCodeComponent',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        language: { type: 'enum', string: 'Language' },
        runtime: { type: 'enum', string: 'Runtime', widget: 'badge' },
        category: { type: 'string', string: 'Category' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        isSystem: { type: 'boolean', string: 'System' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'published', name: 'Published', domain: [['status','=','published']], default: true },
        { id: 'broken', name: 'Broken', domain: [['status','=','broken']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['name'], limit: 50,
    }
  },
  {
    id: 'webcodecomponent.form', name: 'Code Component', model: 'WebCodeComponent', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webcodecomponent.form', name: 'Code Component', type: 'form', model: 'WebCodeComponent', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        description: { type: 'text', string: 'Description' },
        language: { type: 'enum', string: 'Language' },
        runtime: { type: 'enum', string: 'Runtime' },
        sourceCode: { type: 'text', string: 'Source Code', widget: 'code', required: true },
        compiledJs: { type: 'text', string: 'Compiled JS', widget: 'code' },
        sourceHash: { type: 'string', string: 'Source Hash' },
        propsSchema: { type: 'jsonb', string: 'Props Schema' },
        imports: { type: 'jsonb', string: 'Imports' },
        thumbnail: { type: 'string', string: 'Thumbnail URL' },
        category: { type: 'string', string: 'Category' },
        isSystem: { type: 'boolean', string: 'System Component' },
        status: { type: 'enum', string: 'Status' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'language', 'runtime', 'category', 'status'] }
        ],
        tabs: [
          { name: 'Source', groups: [
            { string: 'Code', columns: 1, fields: ['sourceCode'] },
          ]},
          { name: 'Props', groups: [
            { string: 'Typed Prop Schema', columns: 1, fields: ['propsSchema'] },
            { string: 'Allowed Imports', columns: 1, fields: ['imports'] },
          ]},
          { name: 'Build', groups: [
            { string: 'Compiled', columns: 1, fields: ['compiledJs'] },
            { string: 'Hash', columns: 2, fields: ['sourceHash'] },
          ]},
          { name: 'General', groups: [
            { string: 'About', columns: 1, fields: ['description'] },
            { string: 'Preview', columns: 2, fields: ['thumbnail'] },
            { string: 'Scope', columns: 2, fields: ['projectId', 'companyId', 'isSystem'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
