export const sequenceViews = [
  {
    id: 'sequence.list', name: 'Sequences', model: 'Sequence', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'sequence.list', name: 'Sequences', type: 'list', model: 'Sequence',
      fields: {
        code: { type: 'string', string: 'Code' },
        name: { type: 'string', string: 'Name' },
        prefix: { type: 'string', string: 'Prefix' },
        currentValue: { type: 'integer', string: 'Current Value' },
        paddingLength: { type: 'integer', string: 'Padding' },
        resetPeriod: { type: 'selection', string: 'Reset', selection: [['never','Never'],['daily','Daily'],['monthly','Monthly'],['yearly','Yearly']] },
        isActive: { type: 'boolean', string: 'Active' },
      },
      search: true, create: true, edit: true, delete: true, limit: 50,
    }
  },
  {
    id: 'sequence.form', name: 'Sequence', model: 'Sequence', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'sequence.form', name: 'Sequence', type: 'form', model: 'Sequence', edit: true,
      fields: {
        code: { type: 'string', string: 'Code', required: true },
        name: { type: 'string', string: 'Name', required: true },
        description: { type: 'text', string: 'Description' },
        prefix: { type: 'string', string: 'Prefix' },
        suffix: { type: 'string', string: 'Suffix' },
        separator: { type: 'string', string: 'Separator' },
        currentValue: { type: 'integer', string: 'Current Value' },
        minValue: { type: 'integer', string: 'Min Value' },
        maxValue: { type: 'integer', string: 'Max Value' },
        increment: { type: 'integer', string: 'Increment' },
        paddingLength: { type: 'integer', string: 'Padding Length' },
        paddingChar: { type: 'string', string: 'Padding Char' },
        resetPeriod: { type: 'selection', string: 'Reset Period', selection: [['never','Never'],['daily','Daily'],['monthly','Monthly'],['yearly','Yearly']] },
        format: { type: 'string', string: 'Format Pattern' },
        isActive: { type: 'boolean', string: 'Active' },
        isLocked: { type: 'boolean', string: 'Locked' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        branchId: { type: 'many2one', string: 'Branch', relation: 'branches' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['code', 'name', 'isActive', 'isLocked'] }
        ],
        tabs: [
          { name: 'Numbering', groups: [
            { string: 'Format', columns: 2, fields: ['prefix', 'suffix', 'separator', 'format'] },
            { string: 'Counter', columns: 2, fields: ['currentValue', 'minValue', 'maxValue', 'increment'] },
            { string: 'Padding', columns: 2, fields: ['paddingLength', 'paddingChar'] },
          ]},
          { name: 'Reset', groups: [
            { columns: 2, fields: ['resetPeriod'] },
          ]},
          { name: 'Scope', groups: [
            { columns: 2, fields: ['companyId', 'branchId'] },
            { columns: 1, fields: ['description'] },
          ]},
        ],
      },
    }
  },
]
