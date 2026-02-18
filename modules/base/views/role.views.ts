export const roleViews = [
  {
    id: 'role.list', name: 'Roles', model: 'Role', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'role.list', name: 'Roles', type: 'list', model: 'Role',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        description: { type: 'text', string: 'Description' },
        is_active: { type: 'boolean', string: 'Active' },
        sequence: { type: 'integer', string: 'Sequence' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['is_active','=',true]], default: true },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['sequence', 'name'], limit: 20,
    }
  },
  {
    id: 'role.form', name: 'Role', model: 'Role', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'role.form', name: 'Role', type: 'form', model: 'Role', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        description: { type: 'text', string: 'Description' },
        is_active: { type: 'boolean', string: 'Active' },
        sequence: { type: 'integer', string: 'Sequence' },
        chatter: { widget: 'chatter' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'is_active', 'sequence'] }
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
