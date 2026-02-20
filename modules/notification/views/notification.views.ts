export const notificationViews = [
  {
    id: 'notification.list',
    name: 'Notifications',
    model: 'Notification',
    type: 'list',
    module: 'notification',
    is_default: true,
    definition: {
      id: 'notification.list',
      name: 'Notifications',
      type: 'list',
      model: 'Notification',
      fields: {
        title: { type: 'string', string: 'Title' },
        body: { type: 'text', string: 'Body' },
        type: {
          type: 'enum',
          string: 'Type',
          widget: 'badge',
        },
        is_read: { type: 'boolean', string: 'Read' },
        user_id: { type: 'many2one', string: 'User', relation: 'users' },
        createdAt: { type: 'datetime', string: 'Date' },
      },
      search: true,
      create: false,
      edit: false,
      delete: true,
      filters: [
        { id: 'unread', name: 'Unread', domain: [['is_read', '=', false]], default: true },
        { id: 'read', name: 'Read', domain: [['is_read', '=', true]] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['-createdAt'],
      limit: 50,
    },
  },
]
