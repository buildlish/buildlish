export const makerModelViews = [
  {
    id: 'makermodel.list', name: 'Maker Models', model: 'MakerModel', type: 'list', module: 'maker', is_default: true,
    definition: {
      id: 'makermodel.list', name: 'Maker Models', type: 'list', model: 'MakerModel',
      fields: {
        name: { type: 'string', string: 'Name' },
        tableName: { type: 'string', string: 'Table Name' },
        className: { type: 'string', string: 'Class Name' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        sequence: { type: 'integer', string: 'Sequence' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status', '=', 'active']], default: true },
        { id: 'draft', name: 'Draft', domain: [['status', '=', 'draft']] },
        { id: 'inactive', name: 'Inactive', domain: [['status', '=', 'inactive']] },
        { id: 'error', name: 'Error', domain: [['status', '=', 'error']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['sequence'], limit: 50,
    }
  },
  {
    id: 'makermodel.form', name: 'Maker Model', model: 'MakerModel', type: 'form', module: 'maker', is_default: true,
    definition: {
      id: 'makermodel.form', name: 'Maker Model', type: 'form', model: 'MakerModel', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        tableName: { type: 'string', string: 'Table Name', required: true },
        className: { type: 'string', string: 'Class Name', required: true },
        description: { type: 'text', string: 'Description' },
        status: { type: 'enum', string: 'Status' },
        appId: { type: 'many2one', string: 'App', relation: 'modules' },
        sequence: { type: 'integer', string: 'Sequence' },
        schema: { type: 'jsonb', string: 'Schema', widget: 'json' },
        options: { type: 'jsonb', string: 'Options', widget: 'json' },
        workflow: { type: 'jsonb', string: 'Workflow', widget: 'json' },
        relations: { type: 'jsonb', string: 'Relations', widget: 'json' },
        viewDefaults: { type: 'jsonb', string: 'View Defaults', widget: 'json' },
        metadata: { type: 'jsonb', string: 'Metadata', widget: 'json' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'status', 'tableName', 'className', 'appId', 'sequence'] }
        ],
        tabs: [
          { name: 'General', groups: [
            { string: 'Description', columns: 1, fields: ['description'] },
          ]},
          { name: 'Schema', groups: [
            { columns: 1, fields: ['schema'] },
          ]},
          { name: 'Options', groups: [
            { columns: 1, fields: ['options'] },
            { columns: 1, fields: ['workflow'] },
            { columns: 1, fields: ['relations'] },
          ]},
          { name: 'Advanced', groups: [
            { columns: 1, fields: ['viewDefaults'] },
            { columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
