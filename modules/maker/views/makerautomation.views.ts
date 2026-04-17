export const makerAutomationViews = [
  {
    id: 'makerautomation.list', name: 'Automations', model: 'MakerAutomation', type: 'list', module: 'maker', is_default: true,
    definition: {
      id: 'makerautomation.list', name: 'Automations', type: 'list', model: 'MakerAutomation',
      fields: {
        name: { type: 'string', string: 'Name' },
        model: { type: 'string', string: 'Model' },
        trigger: { type: 'enum', string: 'Trigger', widget: 'badge' },
        isActive: { type: 'boolean', string: 'Active' },
        sequence: { type: 'integer', string: 'Sequence' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['isActive', '=', true]], default: true },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['sequence'], limit: 50,
    }
  },
  {
    id: 'makerautomation.form', name: 'Automation', model: 'MakerAutomation', type: 'form', module: 'maker', is_default: true,
    definition: {
      id: 'makerautomation.form', name: 'Automation', type: 'form', model: 'MakerAutomation', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        model: { type: 'string', string: 'Model', required: true },
        trigger: { type: 'enum', string: 'Trigger', required: true },
        isActive: { type: 'boolean', string: 'Active' },
        sequence: { type: 'integer', string: 'Sequence' },
        triggerFields: { type: 'jsonb', string: 'Trigger Fields', widget: 'json' },
        conditionDomain: { type: 'jsonb', string: 'Condition', widget: 'json' },
        actions: { type: 'jsonb', string: 'Actions', widget: 'json', required: true },
        cronExpression: { type: 'string', string: 'Cron Expression' },
        metadata: { type: 'jsonb', string: 'Metadata', widget: 'json' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'model', 'trigger', 'isActive', 'sequence', 'cronExpression'] }
        ],
        tabs: [
          { name: 'Trigger', groups: [
            { columns: 1, fields: ['triggerFields'] },
            { string: 'Conditions', columns: 1, fields: ['conditionDomain'] },
          ]},
          { name: 'Actions', groups: [
            { columns: 1, fields: ['actions'] },
          ]},
          { name: 'Advanced', groups: [
            { columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
