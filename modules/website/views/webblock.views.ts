export const webblockViews = [
  {
    id: 'webblock.list', name: 'Blocks', model: 'WebBlock', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webblock.list', name: 'Blocks', type: 'list', model: 'WebBlock',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        blockType: { type: 'enum', string: 'Type' },
        category: { type: 'string', string: 'Category' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        isSystem: { type: 'boolean', string: 'System' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['blockType', 'name'], limit: 20,
    }
  },
  {
    id: 'webblock.form', name: 'Block', model: 'WebBlock', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webblock.form', name: 'Block', type: 'form', model: 'WebBlock', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        blockType: { type: 'enum', string: 'Block Type', required: true },
        category: { type: 'string', string: 'Category' },
        description: { type: 'text', string: 'Description' },
        status: { type: 'enum', string: 'Status' },
        isSystem: { type: 'boolean', string: 'System Block' },
        thumbnail: { type: 'string', string: 'Thumbnail URL' },
        defaultProps: { type: 'jsonb', string: 'Default Properties' },
        schema: { type: 'jsonb', string: 'Props Schema' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'blockType', 'category', 'status', 'isSystem'] }
        ],
        tabs: [
          { name: 'General', groups: [
            { string: 'Details', columns: 1, fields: ['description'] },
            { string: 'Preview', columns: 2, fields: ['thumbnail', 'companyId'] },
          ]},
          { name: 'Template', groups: [
            { string: 'Default Content', columns: 1, fields: ['defaultProps'] },
            { string: 'Configuration Schema', columns: 1, fields: ['schema'] },
          ]},
        ],
      },
    }
  },
]
