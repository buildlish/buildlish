export const settingsViews = [
  {
    id: 'settings.list', name: 'Settings', model: 'Setting', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'settings.list', name: 'Settings', type: 'list', model: 'Setting',
      fields: {
        scope: { type: 'selection', string: 'Scope', widget: 'badge', selection: [['system','System'],['company','Company'],['branch','Branch'],['department','Department'],['user','User']] },
        module: { type: 'string', string: 'Module' },
        category: { type: 'string', string: 'Category' },
        key: { type: 'string', string: 'Key' },
        label: { type: 'string', string: 'Label' },
        type: { type: 'selection', string: 'Type', selection: [['string','String'],['number','Number'],['boolean','Boolean'],['date','Date'],['json','JSON'],['array','Array']] },
        isPublic: { type: 'boolean', string: 'Public' },
        isReadOnly: { type: 'boolean', string: 'Read-Only' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'system', name: 'System', domain: [['scope','=','system']], default: true },
        { id: 'company', name: 'Company', domain: [['scope','=','company']] },
        { id: 'user', name: 'User', domain: [['scope','=','user']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['module', 'category', 'key'], limit: 50,
    }
  },
  {
    id: 'settings.form', name: 'Setting', model: 'Setting', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'settings.form', name: 'Setting', type: 'form', model: 'Setting', edit: true,
      fields: {
        scope: { type: 'selection', string: 'Scope', required: true, selection: [['system','System'],['company','Company'],['branch','Branch'],['department','Department'],['user','User']] },
        scopeId: { type: 'string', string: 'Scope ID' },
        module: { type: 'string', string: 'Module', required: true },
        category: { type: 'string', string: 'Category', required: true },
        key: { type: 'string', string: 'Key', required: true },
        label: { type: 'string', string: 'Label' },
        description: { type: 'text', string: 'Description' },
        help: { type: 'text', string: 'Help Text' },
        type: { type: 'selection', string: 'Value Type', required: true, selection: [['string','String'],['number','Number'],['boolean','Boolean'],['date','Date'],['json','JSON'],['array','Array']] },
        value: { type: 'json', string: 'Value', required: true },
        defaultValue: { type: 'json', string: 'Default Value' },
        validation: { type: 'json', string: 'Validation Rules' },
        options: { type: 'json', string: 'Options' },
        isPublic: { type: 'boolean', string: 'Public' },
        isReadOnly: { type: 'boolean', string: 'Read-Only' },
        isRequired: { type: 'boolean', string: 'Required' },
        isEncrypted: { type: 'boolean', string: 'Encrypted' },
        sortOrder: { type: 'integer', string: 'Sort Order' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['scope', 'scopeId', 'module', 'category', 'key', 'label'] }
        ],
        tabs: [
          { name: 'Value', groups: [
            { columns: 2, fields: ['type', 'sortOrder'] },
            { columns: 1, fields: ['value', 'defaultValue'] },
          ]},
          { name: 'Validation', groups: [
            { columns: 1, fields: ['validation', 'options'] },
          ]},
          { name: 'Options', groups: [
            { string: 'Flags', columns: 2, fields: ['isPublic', 'isReadOnly', 'isRequired', 'isEncrypted'] },
            { columns: 1, fields: ['description', 'help'] },
          ]},
        ],
      },
    }
  },
]
