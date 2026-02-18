export const groupViews = [
  {
    id: 'group.list', name: 'User Groups', model: 'Group', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'group.list', name: 'User Groups', type: 'list', model: 'Group',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        category: { type: 'string', string: 'Category' },
        parent_id: { type: 'many2one', string: 'Parent Group', relation: 'groups' },
        is_active: { type: 'boolean', string: 'Active' },
        sequence: { type: 'integer', string: 'Sequence' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['is_active','=',true]], default: true },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['category', 'sequence'], limit: 20,
    }
  },
  {
    id: 'group.form', name: 'User Group', model: 'Group', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'group.form', name: 'User Group', type: 'form', model: 'Group', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        category: { type: 'string', string: 'Category' },
        description: { type: 'text', string: 'Description' },
        parent_id: { type: 'many2one', string: 'Parent Group', relation: 'groups' },
        is_active: { type: 'boolean', string: 'Active' },
        sequence: { type: 'integer', string: 'Sequence' },
        chatter: { widget: 'chatter' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'category', 'parent_id', 'is_active', 'sequence'] }
        ],
        tabs: [
          { name: 'Details', groups: [
            { columns: 1, fields: ['description'] }
          ]},
        ],
        footer: [
          { fields: ['chatter'] }
        ],
      },
    }
  },
]
