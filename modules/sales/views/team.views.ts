export const teamViews = [
  {
    id: 'salesteam.list', name: 'Sales Teams', model: 'SalesTeam', type: 'list', module: 'sales', is_default: true,
    definition: {
      id: 'salesteam.list', name: 'Sales Teams', type: 'list', model: 'SalesTeam',
      fields: {
        name: { type: 'string', string: 'Team Name' },
        code: { type: 'string', string: 'Code' },
        leaderId: { type: 'many2one', string: 'Team Leader', relation: 'users' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        invoicedTarget: { type: 'decimal', string: 'Invoiced Target' },
        quotationTarget: { type: 'integer', string: 'Quotation Target' },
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
    id: 'salesteam.form', name: 'Sales Team', model: 'SalesTeam', type: 'form', module: 'sales', is_default: true,
    definition: {
      id: 'salesteam.form', name: 'Sales Team', type: 'form', model: 'SalesTeam', edit: true,
      fields: {
        name: { type: 'string', string: 'Team Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        leaderId: { type: 'many2one', string: 'Team Leader', relation: 'users' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        invoicedTarget: { type: 'decimal', string: 'Invoiced Target' },
        quotationTarget: { type: 'integer', string: 'Quotation Target' },
        color: { type: 'string', string: 'Color' },
        is_active: { type: 'boolean', string: 'Active' },
        description: { type: 'text', string: 'Description' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'leaderId', 'companyId'] }
        ],
        tabs: [
          { name: 'Settings', groups: [
            { string: 'Targets', columns: 2, fields: ['invoicedTarget', 'quotationTarget'] },
            { string: 'Display', columns: 2, fields: ['color', 'is_active'] },
            { string: 'Description', columns: 1, fields: ['description'] },
          ]},
        ],
      },
    }
  },
]
