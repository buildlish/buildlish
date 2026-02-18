export const branchViews = [
  {
    id: 'branch.list', name: 'Branches', model: 'Branch', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'branch.list', name: 'Branches', type: 'list', model: 'Branch',
      fields: {
        code: { type: 'string', string: 'Code' },
        name: { type: 'string', string: 'Name' },
        type: { type: 'selection', string: 'Type', selection: [['headquarters','Headquarters'],['branch','Branch'],['office','Office'],['warehouse','Warehouse'],['store','Store'],['factory','Factory']] },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        managerId: { type: 'many2one', string: 'Manager', relation: 'users' },
        employeeCount: { type: 'integer', string: 'Employees' },
        status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive'],['closing','Closing'],['closed','Closed']] },
      },
      search: true, create: true, edit: true, delete: true, limit: 20,
    }
  },
  {
    id: 'branch.form', name: 'Branch', model: 'Branch', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'branch.form', name: 'Branch', type: 'form', model: 'Branch', edit: true,
      fields: {
        code: { type: 'string', string: 'Code', required: true },
        name: { type: 'string', string: 'Name', required: true },
        description: { type: 'text', string: 'Description' },
        type: { type: 'selection', string: 'Type', selection: [['headquarters','Headquarters'],['branch','Branch'],['office','Office'],['warehouse','Warehouse'],['store','Store'],['factory','Factory']] },
        status: { type: 'selection', string: 'Status', selection: [['active','Active'],['inactive','Inactive'],['closing','Closing'],['closed','Closed']] },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies', required: true },
        managerId: { type: 'many2one', string: 'Manager', relation: 'users' },
        email: { type: 'email', string: 'Email' },
        phone: { type: 'phone', string: 'Phone' },
        fax: { type: 'string', string: 'Fax' },
        timezone: { type: 'string', string: 'Timezone' },
        currency: { type: 'string', string: 'Currency' },
        language: { type: 'string', string: 'Language' },
        employeeCount: { type: 'integer', string: 'Employees' },
        capacity: { type: 'integer', string: 'Capacity' },
        openedAt: { type: 'date', string: 'Opened Date' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['code', 'name', 'type', 'status', 'companyId', 'managerId'] }
        ],
        tabs: [
          { name: 'Contact', groups: [
            { columns: 2, fields: ['email', 'phone', 'fax'] },
          ]},
          { name: 'Details', groups: [
            { string: 'Capacity', columns: 2, fields: ['employeeCount', 'capacity', 'openedAt'] },
            { string: 'Locale', columns: 2, fields: ['timezone', 'currency', 'language'] },
          ]},
          { name: 'Description', groups: [
            { columns: 1, fields: ['description'] },
          ]},
        ],
      },
    }
  },
]
