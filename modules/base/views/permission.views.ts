export const permissionViews = [
  {
    id: 'permission.list', name: 'Permissions', model: 'Permission', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'permission.list', name: 'Permissions', type: 'list', model: 'Permission',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        resource: { type: 'string', string: 'Resource' },
        action: { type: 'string', string: 'Action' },
        module: { type: 'string', string: 'Module' },
        is_active: { type: 'boolean', string: 'Active' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['is_active','=',true]], default: true },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['resource', 'action'], limit: 50,
    }
  },
]
