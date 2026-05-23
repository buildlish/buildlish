export const sagaTemplateViews = [
  {
    id: 'saga_template.list',
    name: 'Saga Templates',
    model: 'SagaTemplate',
    type: 'list',
    module: 'federation',
    is_default: true,
    definition: {
      id: 'saga_template.list',
      name: 'Saga Templates',
      type: 'list',
      model: 'SagaTemplate',
      search: true,
      create: true,
      edit: true,
      delete: true,
      orderBy: ['-updatedAt'],
      fields: {
        name:          { type: 'string',  string: 'Name' },
        code:          { type: 'string',  string: 'Code' },
        isActive:      { type: 'boolean', string: 'Active' },
        source:        { type: 'enum',    string: 'Source' },
        runCount:      { type: 'integer', string: 'Runs' },
        successCount:  { type: 'integer', string: 'Committed' },
        rollbackCount: { type: 'integer', string: 'Rolled back' },
        lastRunAt:     { type: 'datetime', string: 'Last run' },
      },
      filters: [
        { id: 'active',       name: 'Active',       domain: [['isActive', '=', true]] },
        { id: 'ai_generated', name: 'AI-generated', domain: [['source', '=', 'ai_generated']] },
      ],
    },
  },
  {
    id: 'saga_template.form',
    name: 'Saga Template',
    model: 'SagaTemplate',
    type: 'form',
    module: 'federation',
    is_default: true,
    definition: {
      id: 'saga_template.form',
      name: 'Saga Template',
      type: 'form',
      model: 'SagaTemplate',
      edit: true,
      fields: {
        name:         { type: 'string',  string: 'Name', required: true },
        code:         { type: 'string',  string: 'Code', required: true,
                       help: 'Stable identifier (e.g. create_sales_order)' },
        description:  { type: 'text',    string: 'Description' },
        isActive:     { type: 'boolean', string: 'Active' },
        source:       { type: 'enum',    string: 'Source' },
        tags:         { type: 'tags',    string: 'Tags', help: 'Press Enter to add a tag' },
        definition:   { type: 'json',    string: 'Definition',
                       help: '{ name, steps: [{ name, forward, compensate?, maxRetries?, backoffMs? }] }' },
        defaultInput: { type: 'json',    string: 'Default input' },
        runCount:     { type: 'integer', string: 'Run count' },
        successCount: { type: 'integer', string: 'Successful' },
        rollbackCount:{ type: 'integer', string: 'Rolled back' },
        lastRunAt:    { type: 'datetime', string: 'Last run at' },
        lastSagaId:   { type: 'string',  string: 'Last saga id' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'isActive', 'source'] },
        ],
        tabs: [
          {
            name: 'Definition',
            groups: [
              { columns: 1, fields: ['definition', 'defaultInput'] },
            ],
          },
          {
            name: 'Stats',
            groups: [
              { columns: 2, fields: ['runCount', 'successCount', 'rollbackCount', 'lastRunAt', 'lastSagaId'] },
            ],
          },
          {
            name: 'Metadata',
            groups: [
              { columns: 1, fields: ['description', 'tags'] },
            ],
          },
        ],
      },
    },
  },
]
