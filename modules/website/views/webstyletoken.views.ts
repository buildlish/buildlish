export const webstyletokenViews = [
  {
    id: 'webstyletoken.list', name: 'Style Tokens', model: 'WebStyleToken', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webstyletoken.list', name: 'Style Tokens', type: 'list', model: 'WebStyleToken',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        tokenType: { type: 'enum', string: 'Type', widget: 'badge' },
        themeId: { type: 'many2one', string: 'Theme', relation: 'web_themes' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        sortOrder: { type: 'integer', string: 'Order' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'colors', name: 'Colors', domain: [['tokenType','=','color']] },
        { id: 'spacing', name: 'Spacing', domain: [['tokenType','=','spacing']] },
        { id: 'typography', name: 'Typography', domain: ['|','|','|',['tokenType','=','font_family'],['tokenType','=','font_size'],['tokenType','=','font_weight'],['tokenType','=','line_height']] },
        { id: 'all', name: 'All', domain: [], default: true },
      ],
      orderBy: ['tokenType', 'sortOrder', 'name'], limit: 50,
    }
  },
  {
    id: 'webstyletoken.form', name: 'Style Token', model: 'WebStyleToken', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webstyletoken.form', name: 'Style Token', type: 'form', model: 'WebStyleToken', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        tokenType: { type: 'enum', string: 'Token Type', required: true },
        value: { type: 'jsonb', string: 'Value', required: true },
        description: { type: 'text', string: 'Description' },
        themeId: { type: 'many2one', string: 'Theme', relation: 'web_themes' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        status: { type: 'enum', string: 'Status' },
        sortOrder: { type: 'integer', string: 'Sort Order' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'tokenType', 'status', 'sortOrder'] }
        ],
        tabs: [
          { name: 'General', groups: [
            { string: 'Value', columns: 1, fields: ['value'] },
            { string: 'Description', columns: 1, fields: ['description'] },
          ]},
          { name: 'Scope', groups: [
            { string: 'Where this token lives', columns: 2, fields: ['themeId', 'projectId', 'companyId'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
