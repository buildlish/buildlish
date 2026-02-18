export const departmentViews = [
  {
    id: 'department.list', name: 'Departments', model: 'Department', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'department.list', name: 'Departments', type: 'list', model: 'Department',
      fields: {
        code: { type: 'string', string: 'Code' },
        name: { type: 'string', string: 'Name' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        managerId: { type: 'many2one', string: 'Manager', relation: 'users' },
        headcount: { type: 'integer', string: 'Headcount' },
        budget: { type: 'decimal', string: 'Budget' },
        status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive'],['reorganizing','Reorganizing']] },
      },
      search: true, create: true, edit: true, delete: true, limit: 20,
    }
  },
  {
    id: 'department.form', name: 'Department', model: 'Department', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'department.form', name: 'Department', type: 'form', model: 'Department', edit: true,
      fields: {
        code: { type: 'string', string: 'Code', required: true },
        name: { type: 'string', string: 'Name', required: true },
        description: { type: 'text', string: 'Description' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies', required: true },
        managerId: { type: 'many2one', string: 'Manager', relation: 'users' },
        status: { type: 'selection', string: 'Status', selection: [['active','Active'],['inactive','Inactive'],['reorganizing','Reorganizing']] },
        headcount: { type: 'integer', string: 'Headcount' },
        budget: { type: 'decimal', string: 'Budget' },
        costCenter: { type: 'string', string: 'Cost Center' },
        profitCenter: { type: 'string', string: 'Profit Center' },
        location: { type: 'string', string: 'Location' },
        email: { type: 'email', string: 'Email' },
        phone: { type: 'phone', string: 'Phone' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['code', 'name', 'companyId', 'managerId', 'status'] }
        ],
        tabs: [
          { name: 'Details', groups: [
            { string: 'Info', columns: 2, fields: ['headcount', 'budget', 'costCenter', 'profitCenter'] },
            { string: 'Contact', columns: 2, fields: ['location', 'email', 'phone'] },
          ]},
          { name: 'Description', groups: [
            { columns: 1, fields: ['description'] },
          ]},
        ],
      },
    }
  },
]
