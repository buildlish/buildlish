export const tagViews = [
  {
    id: 'crmtag.list', name: 'Tags', model: 'CrmTag', type: 'list', module: 'crm', is_default: true,
    definition: {
      id: 'crmtag.list', name: 'Tags', type: 'list', model: 'CrmTag',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        color: { type: 'string', string: 'Color' },
        is_active: { type: 'boolean', string: 'Active' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['is_active','=',true]], default: true },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['name'], limit: 20,
    }
  },
  {
    id: 'crmtag.form', name: 'Tag', model: 'CrmTag', type: 'form', module: 'crm', is_default: true,
    definition: {
      id: 'crmtag.form', name: 'Tag', type: 'form', model: 'CrmTag', edit: true,
      fields: {
        name: { type: 'string', string: 'Tag Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        color: { type: 'string', string: 'Color' },
        is_active: { type: 'boolean', string: 'Active' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'color', 'is_active'] }
        ],
      },
    }
  },
]
