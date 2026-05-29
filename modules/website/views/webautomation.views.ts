export const webautomationViews = [
  {
    id: 'webautomation.list', name: 'Automations', model: 'WebAutomation', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webautomation.list', name: 'Automations', type: 'list', model: 'WebAutomation',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        triggerType: { type: 'enum', string: 'Trigger', widget: 'badge' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        runCount: { type: 'integer', string: 'Runs' },
        errorCount: { type: 'integer', string: 'Errors' },
        lastRunAt: { type: 'datetime', string: 'Last Run' },
        isActive: { type: 'boolean', string: 'Active' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active'], ['isActive','=',true]], default: true },
        { id: 'paused', name: 'Paused', domain: [['status','=','paused']] },
        { id: 'errors', name: 'With Errors', domain: [['errorCount','>',0]] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['lastRunAt DESC', 'name'], limit: 50,
    }
  },
  {
    id: 'webautomation.form', name: 'Automation', model: 'WebAutomation', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webautomation.form', name: 'Automation', type: 'form', model: 'WebAutomation', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        description: { type: 'text', string: 'Description' },
        triggerType: { type: 'enum', string: 'Trigger Type', required: true },
        triggerConfig: { type: 'jsonb', string: 'Trigger Config' },
        actions: { type: 'jsonb', string: 'Action Graph' },
        conditions: { type: 'jsonb', string: 'Run-If Conditions' },
        isActive: { type: 'boolean', string: 'Active' },
        status: { type: 'enum', string: 'Status' },
        runCount: { type: 'integer', string: 'Runs' },
        errorCount: { type: 'integer', string: 'Errors' },
        lastRunAt: { type: 'datetime', string: 'Last Run' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'triggerType', 'isActive', 'status'] }
        ],
        tabs: [
          { name: 'Trigger', groups: [
            { string: 'Trigger Config', columns: 1, fields: ['triggerConfig'] },
            { string: 'Conditions', columns: 1, fields: ['conditions'] },
          ]},
          { name: 'Actions', groups: [
            { string: 'Action Graph', columns: 1, fields: ['actions'] },
          ]},
          { name: 'General', groups: [
            { string: 'About', columns: 1, fields: ['description'] },
            { string: 'Scope', columns: 2, fields: ['projectId', 'companyId'] },
          ]},
          { name: 'Stats', groups: [
            { string: 'Execution', columns: 3, fields: ['runCount', 'errorCount', 'lastRunAt'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
