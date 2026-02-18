export const sessionViews = [
  {
    id: 'session.list', name: 'Sessions', model: 'Session', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'session.list', name: 'Sessions', type: 'list', model: 'Session',
      fields: {
        userId: { type: 'many2one', string: 'User', relation: 'users' },
        device: { type: 'string', string: 'Device' },
        browser: { type: 'string', string: 'Browser' },
        ipAddress: { type: 'string', string: 'IP Address' },
        isActive: { type: 'boolean', string: 'Active' },
        lastActivityAt: { type: 'datetime', string: 'Last Activity' },
        expiresAt: { type: 'datetime', string: 'Expires' },
        createdAt: { type: 'datetime', string: 'Created' },
      },
      search: true, create: false, edit: false, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['isActive','=',true]], default: true },
        { id: 'expired', name: 'Expired', domain: [['isActive','=',false]] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['-lastActivityAt'], limit: 50,
    }
  },
]
