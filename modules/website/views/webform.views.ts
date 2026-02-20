export const webformViews = [
  {
    id: 'webform.list', name: 'Forms', model: 'WebForm', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webform.list', name: 'Forms', type: 'list', model: 'WebForm',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        targetModel: { type: 'string', string: 'Target Model' },
        submitAction: { type: 'enum', string: 'Action' },
        autoFields: { type: 'boolean', string: 'Auto Fields' },
        isActive: { type: 'boolean', string: 'Active' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['isActive','=',true]], default: true },
        { id: 'model', name: 'Model-Driven', domain: [['submitAction','=','model']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['name'], limit: 20,
    }
  },
  {
    id: 'webform.form', name: 'Form', model: 'WebForm', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webform.form', name: 'Form', type: 'form', model: 'WebForm', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        description: { type: 'text', string: 'Description' },
        isActive: { type: 'boolean', string: 'Active' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        submitAction: { type: 'enum', string: 'Submit Action', required: true },
        requireAuth: { type: 'boolean', string: 'Require Authentication' },
        targetModel: { type: 'string', string: 'Target Model (e.g. crm_leads, companies)' },
        autoFields: { type: 'boolean', string: 'Auto-Generate Fields from Model' },
        visibleFields: { type: 'jsonb', string: 'Visible Fields (array of field names)' },
        fieldMapping: { type: 'jsonb', string: 'Field Mapping (formField \u2192 modelField)' },
        hiddenDefaults: { type: 'jsonb', string: 'Hidden Defaults (auto-fill values)' },
        fields: { type: 'jsonb', string: 'Custom Fields (when not using model)' },
        submitConfig: { type: 'jsonb', string: 'Action Config' },
        successMessage: { type: 'string', string: 'Success Message' },
        successRedirect: { type: 'string', string: 'Redirect URL After Submit' },
        buttonText: { type: 'string', string: 'Button Text' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'isActive', 'projectId', 'submitAction'] }
        ],
        tabs: [
          { name: 'Model Integration', groups: [
            { string: 'Target Model', columns: 2, fields: ['targetModel', 'autoFields'] },
            { string: 'Field Control', columns: 1, fields: ['visibleFields', 'fieldMapping'] },
            { string: 'Default Values', columns: 1, fields: ['hiddenDefaults'] },
          ]},
          { name: 'Custom Fields', groups: [
            { string: 'Manual Field Definitions (used when no target model)', columns: 1, fields: ['fields'] },
            { columns: 1, fields: ['description'] },
          ]},
          { name: 'Actions', groups: [
            { string: 'Submit Configuration', columns: 1, fields: ['submitConfig'] },
            { string: 'User Feedback', columns: 2, fields: ['successMessage', 'successRedirect'] },
            { columns: 2, fields: ['buttonText', 'requireAuth'] },
          ]},
          { name: 'Settings', groups: [
            { columns: 2, fields: ['companyId'] },
          ]},
        ],
      },
    }
  },
]
