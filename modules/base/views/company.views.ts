export const companyViews = [
  {
    id: 'company.list', name: 'Companies', model: 'Company', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'company.list', name: 'Companies', type: 'list', model: 'Company',
      fields: {
        code: { type: 'string', string: 'Code' },
        name: { type: 'string', string: 'Name' },
        type: { type: 'selection', string: 'Type', selection: [['corporation','Corporation'],['llc','LLC'],['partnership','Partnership'],['sole_proprietorship','Sole Proprietorship'],['nonprofit','Non-Profit'],['government','Government']] },
        status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive'],['suspended','Suspended'],['dissolved','Dissolved']] },
        industry: { type: 'string', string: 'Industry' },
        email: { type: 'email', string: 'Email' },
        phone: { type: 'phone', string: 'Phone' },
        website: { type: 'url', string: 'Website' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'inactive', name: 'Inactive', domain: [['status','=','inactive']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['name'], limit: 20,
    }
  },
  {
    id: 'company.form', name: 'Company', model: 'Company', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'company.form', name: 'Company', type: 'form', model: 'Company', edit: true,
      fields: {
        code: { type: 'string', string: 'Code', required: true },
        name: { type: 'string', string: 'Company Name', required: true },
        legalName: { type: 'string', string: 'Legal Name' },
        tradeName: { type: 'string', string: 'Trade Name' },
        type: { type: 'selection', string: 'Type', required: true, selection: [['corporation','Corporation'],['llc','LLC'],['partnership','Partnership'],['sole_proprietorship','Sole Proprietorship'],['nonprofit','Non-Profit'],['government','Government']] },
        status: { type: 'selection', string: 'Status', required: true, selection: [['active','Active'],['inactive','Inactive'],['suspended','Suspended'],['dissolved','Dissolved']] },
        registrationNumber: { type: 'string', string: 'Registration Number' },
        taxId: { type: 'string', string: 'Tax ID' },
        vatNumber: { type: 'string', string: 'VAT Number' },
        industry: { type: 'string', string: 'Industry' },
        employeeCount: { type: 'integer', string: 'Employee Count' },
        annualRevenue: { type: 'decimal', string: 'Annual Revenue' },
        fiscalYearEnd: { type: 'string', string: 'Fiscal Year End' },
        website: { type: 'url', string: 'Website' },
        email: { type: 'email', string: 'Email' },
        phone: { type: 'phone', string: 'Phone' },
        fax: { type: 'string', string: 'Fax' },
        defaultCurrency: { type: 'string', string: 'Default Currency' },
        defaultLanguage: { type: 'string', string: 'Default Language' },
        timezone: { type: 'string', string: 'Timezone' },
        foundedDate: { type: 'date', string: 'Founded Date' },
        incorporationDate: { type: 'date', string: 'Incorporation Date' },
        chatter: { widget: 'chatter' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['code', 'name', 'legalName', 'tradeName', 'type', 'status'] }
        ],
        tabs: [
          { name: 'General', groups: [
            { string: 'Business', columns: 2, fields: ['industry', 'employeeCount', 'annualRevenue', 'fiscalYearEnd'] },
            { string: 'Dates', columns: 2, fields: ['foundedDate', 'incorporationDate'] },
          ]},
          { name: 'Contact', groups: [
            { columns: 2, fields: ['email', 'phone', 'fax', 'website'] },
          ]},
          { name: 'Settings', groups: [
            { string: 'Legal', columns: 2, fields: ['registrationNumber', 'taxId', 'vatNumber'] },
            { string: 'Defaults', columns: 2, fields: ['defaultCurrency', 'defaultLanguage', 'timezone'] },
          ]},
        ],
        footer: [
          { fields: ['chatter'] }
        ],
      },
    }
  },
]
