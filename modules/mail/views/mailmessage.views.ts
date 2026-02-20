export const mailMessageViews = [
  {
    id: 'mailmessage.list',
    name: 'Messages',
    model: 'MailMessage',
    type: 'list',
    module: 'mail',
    is_default: true,
    definition: {
      id: 'mailmessage.list',
      name: 'Messages',
      type: 'list',
      model: 'MailMessage',
      fields: {
        subject: { type: 'string', string: 'Subject' },
        body: { type: 'text', string: 'Body' },
        message_type: {
          type: 'enum',
          string: 'Type',
          widget: 'badge',
        },
        author_id: { type: 'many2one', string: 'Author', relation: 'users' },
        model: { type: 'string', string: 'Model' },
        status: {
          type: 'enum',
          string: 'Status',
          widget: 'badge',
        },
        createdAt: { type: 'datetime', string: 'Date' },
      },
      search: true,
      create: false,
      edit: false,
      delete: true,
      filters: [
        { id: 'all', name: 'All', domain: [], default: true },
        { id: 'internal', name: 'Internal', domain: [['message_type', '=', 'internal']] },
        { id: 'comments', name: 'Comments', domain: [['message_type', '=', 'comment']] },
      ],
      orderBy: ['-createdAt'],
      limit: 50,
    },
  },
]
