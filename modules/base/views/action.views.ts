export const actionViews = [
  {
    id: 'action.list', name: 'Actions', model: 'Action', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'action.list', name: 'Actions', type: 'list', model: 'Action',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        type: { type: 'selection', string: 'Type', widget: 'badge', selection: [['window','Window'],['url','URL'],['server','Server'],['client','Client'],['report','Report'],['wizard','Wizard']] },
        model: { type: 'string', string: 'Model' },
        target: { type: 'selection', string: 'Target', selection: [['current','Current'],['new','New'],['modal','Modal'],['fullscreen','Fullscreen']] },
        isActive: { type: 'boolean', string: 'Active' },
        sequence: { type: 'integer', string: 'Sequence' },
      },
      search: true, create: true, edit: true, delete: true, limit: 50,
    }
  },
  {
    id: 'action.form', name: 'Action', model: 'Action', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'action.form', name: 'Action', type: 'form', model: 'Action', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code' },
        description: { type: 'text', string: 'Description' },
        type: { type: 'selection', string: 'Type', required: true, selection: [['window','Window'],['url','URL'],['server','Server'],['client','Client'],['report','Report'],['wizard','Wizard']] },
        model: { type: 'string', string: 'Model' },
        viewId: { type: 'string', string: 'View ID' },
        viewMode: { type: 'string', string: 'View Mode' },
        target: { type: 'selection', string: 'Target', selection: [['current','Current'],['new','New'],['modal','Modal'],['fullscreen','Fullscreen']] },
        url: { type: 'url', string: 'URL' },
        method: { type: 'string', string: 'Method' },
        icon: { type: 'string', string: 'Icon' },
        isActive: { type: 'boolean', string: 'Active' },
        sequence: { type: 'integer', string: 'Sequence' },
        binding: { type: 'selection', string: 'Binding', selection: [['action','Action'],['action_multi','Multi Action'],['report','Report'],['none','None']] },
        bindingModel: { type: 'string', string: 'Binding Model' },
        context: { type: 'json', string: 'Context' },
        domain: { type: 'json', string: 'Domain' },
        params: { type: 'json', string: 'Parameters' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'type', 'target', 'isActive', 'sequence'] }
        ],
        tabs: [
          { name: 'Action', groups: [
            { string: 'View', columns: 2, fields: ['model', 'viewId', 'viewMode'] },
            { string: 'URL / Server', columns: 2, fields: ['url', 'method', 'icon'] },
          ]},
          { name: 'Binding', groups: [
            { columns: 2, fields: ['binding', 'bindingModel'] },
          ]},
          { name: 'Advanced', groups: [
            { columns: 1, fields: ['context', 'domain', 'params', 'description'] },
          ]},
        ],
      },
    }
  },
]
