export const configViews = [
  {
    id: 'config.list', name: 'Configuration', model: 'Config', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'config.list', name: 'Configuration', type: 'list', model: 'Config',
      fields: {
        key: { type: 'string', string: 'Key' },
        label: { type: 'string', string: 'Label' },
        module: { type: 'string', string: 'Module' },
        category: { type: 'string', string: 'Category' },
        valueType: { type: 'selection', string: 'Type', selection: [['string','String'],['number','Number'],['boolean','Boolean'],['json','JSON'],['text','Text'],['url','URL'],['email','Email'],['color','Color'],['selection','Selection']] },
        isSystem: { type: 'boolean', string: 'System' },
        isReadOnly: { type: 'boolean', string: 'Read-Only' },
        sequence: { type: 'integer', string: 'Seq' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'general', name: 'General', domain: [['category','=','general']], default: true },
        { id: 'email', name: 'Email', domain: [['category','=','email']] },
        { id: 'security', name: 'Security', domain: [['category','=','security']] },
        { id: 'appearance', name: 'Appearance', domain: [['category','=','appearance']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['module', 'category', 'sequence'], limit: 50,
    }
  },
  {
    id: 'config.form', name: 'Config', model: 'Config', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'config.form', name: 'Configuration', type: 'form', model: 'Config', edit: true,
      fields: {
        key: { type: 'string', string: 'Key', required: true },
        label: { type: 'string', string: 'Label', required: true },
        description: { type: 'text', string: 'Description' },
        module: { type: 'string', string: 'Module', required: true },
        category: { type: 'string', string: 'Category', required: true },
        subcategory: { type: 'string', string: 'Subcategory' },
        valueType: { type: 'selection', string: 'Value Type', required: true, selection: [['string','String'],['number','Number'],['boolean','Boolean'],['json','JSON'],['text','Text'],['url','URL'],['email','Email'],['color','Color'],['selection','Selection']] },
        value: { type: 'json', string: 'Value', required: true },
        defaultValue: { type: 'json', string: 'Default Value' },
        options: { type: 'json', string: 'Options (for selection type)' },
        validation: { type: 'json', string: 'Validation Rules' },
        icon: { type: 'string', string: 'Icon' },
        help: { type: 'text', string: 'Help Text' },
        placeholder: { type: 'string', string: 'Placeholder' },
        isSystem: { type: 'boolean', string: 'System Config' },
        isReadOnly: { type: 'boolean', string: 'Read-Only' },
        isRequired: { type: 'boolean', string: 'Required' },
        isVisible: { type: 'boolean', string: 'Visible' },
        sequence: { type: 'integer', string: 'Sequence' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['key', 'label', 'module', 'category', 'valueType', 'sequence'] }
        ],
        tabs: [
          { name: 'Value', groups: [
            { columns: 1, fields: ['value', 'defaultValue'] },
            { columns: 1, fields: ['options'] },
          ]},
          { name: 'Display', groups: [
            { columns: 2, fields: ['subcategory', 'icon', 'placeholder'] },
            { columns: 1, fields: ['description', 'help'] },
          ]},
          { name: 'Flags', groups: [
            { columns: 2, fields: ['isSystem', 'isReadOnly', 'isRequired', 'isVisible'] },
            { columns: 1, fields: ['validation'] },
          ]},
        ],
      },
    }
  },
]
