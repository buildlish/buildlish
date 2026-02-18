export const stageViews = [
  {
    id: 'crmstage.list', name: 'Stages', model: 'CrmStage', type: 'list', module: 'crm', is_default: true,
    definition: {
      id: 'crmstage.list', name: 'Stages', type: 'list', model: 'CrmStage',
      fields: {
        sequence: { type: 'integer', string: 'Sequence' },
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        probability: { type: 'decimal', string: 'Probability (%)' },
        isWon: { type: 'boolean', string: 'Won Stage' },
        isFolded: { type: 'boolean', string: 'Folded' },
        is_active: { type: 'boolean', string: 'Active' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['is_active','=',true]], default: true },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['sequence'], limit: 20,
    }
  },
  {
    id: 'crmstage.form', name: 'Stage', model: 'CrmStage', type: 'form', module: 'crm', is_default: true,
    definition: {
      id: 'crmstage.form', name: 'Stage', type: 'form', model: 'CrmStage', edit: true,
      fields: {
        name: { type: 'string', string: 'Stage Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        sequence: { type: 'integer', string: 'Sequence' },
        probability: { type: 'decimal', string: 'Probability (%)' },
        isWon: { type: 'boolean', string: 'Is Won Stage' },
        isFolded: { type: 'boolean', string: 'Folded in Kanban' },
        color: { type: 'string', string: 'Color' },
        is_active: { type: 'boolean', string: 'Active' },
        description: { type: 'text', string: 'Description' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'sequence', 'probability'] }
        ],
        tabs: [
          { name: 'Settings', groups: [
            { string: 'Display', columns: 2, fields: ['isWon', 'isFolded', 'color', 'is_active'] },
            { string: 'Description', columns: 1, fields: ['description'] },
          ]},
        ],
      },
    }
  },
]
