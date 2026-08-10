export const secretaccesslogViews = [
  {
    id: 'secretaccesslog.list', name: 'Audit Log', model: 'SecretAccessLog', type: 'list', module: 'secrets', is_default: true,
    definition: {
      id: 'secretaccesslog.list', name: 'Audit Log', type: 'list', model: 'SecretAccessLog',
      fields: {
        timestamp: { type: 'datetime', string: 'When' },
        secretCode: { type: 'string', string: 'Secret' },
        action: { type: 'enum', string: 'Action', widget: 'badge' },
        actorType: { type: 'enum', string: 'Actor', widget: 'badge' },
        actorId: { type: 'string', string: 'Actor ID' },
        moduleCode: { type: 'string', string: 'Module' },
        resolvedScope: { type: 'string', string: 'Scope' },
        success: { type: 'boolean', string: 'OK' },
        ipAddress: { type: 'string', string: 'IP' },
      },
      search: true, create: false, edit: false, delete: false,
      filters: [
        { id: 'failures', name: 'Failures', domain: [['success','=',false]] },
        { id: 'reads', name: 'Reads', domain: [['action','=','read']] },
        { id: 'writes', name: 'Writes', domain: { OR: [['action','=','create'],['action','=','update']] } },
        { id: 'modules', name: 'Module Reads', domain: [['actorType','=','module']] },
        { id: 'all', name: 'All', domain: [], default: true },
      ],
      orderBy: ['timestamp DESC'], limit: 100,
    }
  },
  {
    id: 'secretaccesslog.form', name: 'Audit Entry', model: 'SecretAccessLog', type: 'form', module: 'secrets', is_default: true,
    definition: {
      id: 'secretaccesslog.form', name: 'Audit Entry', type: 'form', model: 'SecretAccessLog', edit: false,
      fields: {
        timestamp: { type: 'datetime', string: 'When' },
        secretId: { type: 'many2one', string: 'Secret', relation: 'secrets' },
        secretCode: { type: 'string', string: 'Secret Code' },
        action: { type: 'enum', string: 'Action' },
        actorType: { type: 'enum', string: 'Actor Type' },
        actorId: { type: 'string', string: 'Actor ID' },
        actorName: { type: 'string', string: 'Actor Name' },
        moduleCode: { type: 'string', string: 'Module' },
        ipAddress: { type: 'string', string: 'IP Address' },
        userAgent: { type: 'string', string: 'User Agent' },
        requestId: { type: 'string', string: 'Request ID' },
        surface: { type: 'string', string: 'Surface' },
        resolvedScope: { type: 'string', string: 'Resolved Scope' },
        success: { type: 'boolean', string: 'Success' },
        error: { type: 'text', string: 'Error' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['timestamp', 'secretCode', 'action', 'success'] }
        ],
        tabs: [
          { name: 'Actor', groups: [
            { string: 'Who', columns: 2, fields: ['actorType', 'actorId', 'actorName', 'moduleCode'] },
          ]},
          { name: 'Context', groups: [
            { string: 'Request', columns: 2, fields: ['ipAddress', 'userAgent', 'requestId', 'surface'] },
            { string: 'Resolution', columns: 2, fields: ['resolvedScope', 'companyId'] },
          ]},
          { name: 'Error', groups: [
            { string: 'Error Detail', columns: 1, fields: ['error'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
