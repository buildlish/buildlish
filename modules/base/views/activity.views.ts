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
]
