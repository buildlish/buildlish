export const activityViews = [
  {
    id: 'activity.list', name: 'Activities', model: 'Activity', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'activity.list', name: 'Activities', type: 'list', model: 'Activity',
      fields: {
        type: { type: 'selection', string: 'Type', widget: 'badge', selection: [['login','Login'],['logout','Logout'],['create','Create'],['read','Read'],['update','Update'],['delete','Delete'],['export','Export'],['import','Import'],['api_call','API Call'],['other','Other']] },
        userId: { type: 'many2one', string: 'User', relation: 'users' },
        resource: { type: 'string', string: 'Resource' },
        action: { type: 'string', string: 'Action' },
        method: { type: 'string', string: 'Method' },
        statusCode: { type: 'integer', string: 'Status' },
        ipAddress: { type: 'string', string: 'IP Address' },
        duration: { type: 'integer', string: 'Duration (ms)' },
        createdAt: { type: 'datetime', string: 'Date' },
      },
      search: true, create: false, edit: false, delete: false,
      filters: [
        { id: 'logins', name: 'Logins', domain: [['type','=','login']] },
        { id: 'writes', name: 'Writes', domain: [['type','in',['create','update','delete']]] },
        { id: 'errors', name: 'Errors', domain: [['statusCode','>=',400]] },
        { id: 'all', name: 'All', domain: [], default: true },
      ],
      orderBy: ['-createdAt'], limit: 50,
    }
  },
  {
    id: 'activity.form', name: 'Activity', model: 'Activity', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'activity.form', name: 'Activity', type: 'form', model: 'Activity', edit: false,
      fields: {
        type: { type: 'selection', string: 'Type', readonly: true, selection: [['login','Login'],['logout','Logout'],['create','Create'],['read','Read'],['update','Update'],['delete','Delete'],['export','Export'],['import','Import'],['api_call','API Call'],['other','Other']] },
        userId: { type: 'many2one', string: 'User', relation: 'users', readonly: true },
        sessionId: { type: 'many2one', string: 'Session', relation: 'sessions', readonly: true },
        resource: { type: 'string', string: 'Resource', readonly: true },
        resourceId: { type: 'string', string: 'Resource ID', readonly: true },
        action: { type: 'string', string: 'Action', readonly: true },
        method: { type: 'string', string: 'HTTP Method', readonly: true },
        path: { type: 'string', string: 'Path', readonly: true },
        statusCode: { type: 'integer', string: 'Status Code', readonly: true },
        ipAddress: { type: 'string', string: 'IP Address', readonly: true },
        userAgent: { type: 'text', string: 'User Agent', readonly: true },
        duration: { type: 'integer', string: 'Duration (ms)', readonly: true },
        errorMessage: { type: 'text', string: 'Error', readonly: true },
        createdAt: { type: 'datetime', string: 'Date', readonly: true },
        chatter: { widget: 'chatter' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['type', 'userId', 'resource', 'action', 'method', 'statusCode'] }
        ],
        tabs: [
          { name: 'Details', groups: [
            { string: 'Request', columns: 2, fields: ['path', 'ipAddress', 'duration', 'sessionId'] },
            { string: 'Response', columns: 1, fields: ['errorMessage', 'userAgent'] },
          ]},
        ],
        footer: [
          { fields: ['chatter'] }
        ],
      },
    }
  },
]
