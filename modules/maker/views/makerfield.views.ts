export const makerFieldViews = [
  {
    id: 'makerfield.list', name: 'Custom Fields', model: 'MakerField', type: 'list', module: 'maker', is_default: true,
    definition: {
      id: 'makerfield.list', name: 'Custom Fields', type: 'list', model: 'MakerField',
      fields: {
        fieldName: { type: 'string', string: 'Field Name' },
        label: { type: 'string', string: 'Label' },
        tableName: { type: 'string', string: 'Target Model' },
        fieldType: { type: 'string', string: 'Type' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        relationTable: { type: 'string', string: 'Relation' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status', '=', 'active']], default: true },
        { id: 'inactive', name: 'Inactive', domain: [['status', '=', 'inactive']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['tableName', 'fieldName'], limit: 50,
    }
  },
  {
    id: 'makerfield.form', name: 'Custom Field', model: 'MakerField', type: 'form', module: 'maker', is_default: true,
    definition: {
      id: 'makerfield.form', name: 'Custom Field', type: 'form', model: 'MakerField', edit: true,
      fields: {
        fieldName: { type: 'string', string: 'Field Name', required: true },
        label: { type: 'string', string: 'Label', required: true },
        tableName: { type: 'string', string: 'Target Model', required: true },
        fieldType: { type: 'string', string: 'Field Type', required: true },
        status: { type: 'enum', string: 'Status' },
        relationTable: { type: 'string', string: 'Relation Table' },
        definition: { type: 'jsonb', string: 'Definition', widget: 'json' },
        addedToViews: { type: 'jsonb', string: 'Added to Views', widget: 'json' },
        metadata: { type: 'jsonb', string: 'Metadata', widget: 'json' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['fieldName', 'label', 'tableName', 'fieldType', 'status', 'relationTable'] }
        ],
        tabs: [
          { name: 'Definition', groups: [
            { columns: 1, fields: ['definition'] },
          ]},
          { name: 'Views', groups: [
            { columns: 1, fields: ['addedToViews'] },
          ]},
          { name: 'Advanced', groups: [
            { columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
