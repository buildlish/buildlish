export const logMessageViews = [
  {
    id: 'logmessage.list', name: 'Log Messages', model: 'LogMessage', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'logmessage.list', name: 'Log Messages', type: 'list', model: 'LogMessage',
      fields: {
        model: { type: 'string', string: 'Model' },
        record_id: { type: 'string', string: 'Record ID' },
        type: { type: 'selection', string: 'Type', widget: 'badge', selection: [['note','Note'],['comment','Comment'],['system','System']] },
        body: { type: 'text', string: 'Body' },
        author_id: { type: 'many2one', string: 'Author', relation: 'users' },
        createdAt: { type: 'datetime', string: 'Date' },
      },
      search: true, create: false, edit: false, delete: true,
      filters: [
        { id: 'notes', name: 'Notes', domain: [['type','=','note']], default: true },
        { id: 'comments', name: 'Comments', domain: [['type','=','comment']] },
        { id: 'system', name: 'System', domain: [['type','=','system']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['-createdAt'], limit: 50,
    }
  },
]
