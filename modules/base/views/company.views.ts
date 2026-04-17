export const companyViews = [
  {
    id: 'company.list', name: 'Companies', model: 'Company', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'company.list', name: 'Companies', type: 'list', model: 'Company',
      fields: {
        logo: { type: 'text', widget: 'image', string: 'Logo' },
        code: { type: 'string', string: 'Code' },
        name: { type: 'string', string: 'Name' },
        type: { type: 'enum', string: 'Type' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        industry: { type: 'string', string: 'Industry' },
        email: { type: 'email', string: 'Email' },
        phone: { type: 'phone', string: 'Phone' },
        website: { type: 'url', string: 'Website' },
      },
      search: true, create: true, edit: true, delete: true, export: true,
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
        logo: { type: 'text', widget: 'image', string: 'Logo', size: 'lg' },
        code: { type: 'string', string: 'Code', required: true },
        name: { type: 'string', string: 'Company Name', required: true },
        legalName: { type: 'string', string: 'Legal Name' },
        tradeName: { type: 'string', string: 'Trade Name' },
        type: { type: 'enum', string: 'Type', required: true },
        status: { type: 'enum', string: 'Status', required: true },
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
        defaultCurrencyId: { type: 'many2one', string: 'Default Currency', relation: 'currencies' },
        defaultLanguageId: { type: 'many2one', string: 'Default Language', relation: 'languages' },
        timezone: { type: 'string', string: 'Timezone' },
        foundedDate: { type: 'date', string: 'Founded Date' },
        incorporationDate: { type: 'date', string: 'Incorporation Date' },
        languageIds: { type: 'many2many', widget: 'many2many_tags', string: 'Active Languages', relation: 'languages', displayField: 'name', secondaryField: 'isoCode', domain: [['status', '=', 'active']] },
        chatter: { widget: 'chatter' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['logo', 'code', 'name', 'legalName', 'tradeName', 'type', 'status'] }
        ],
        tabs: [
          { name: 'General', groups: [
            { string: 'Business', columns: 2, fields: ['industry', 'employeeCount', 'annualRevenue', 'fiscalYearEnd'] },
            { string: 'Dates', columns: 2, fields: ['foundedDate', 'incorporationDate'] },
          ]},
          { name: 'Contact', groups: [
            { columns: 2, fields: ['email', 'phone', 'fax', 'website'] },
          ]},
          { name: 'Languages', groups: [
            { string: 'Default', columns: 2, fields: ['defaultLanguageId'] },
            { string: 'Active Languages', columns: 1, fields: ['languageIds'] },
          ]},
          { name: 'Settings', groups: [
            { string: 'Legal', columns: 2, fields: ['registrationNumber', 'taxId', 'vatNumber'] },
            { string: 'Defaults', columns: 2, fields: ['defaultCurrencyId', 'timezone'] },
          ]},
        ],
        footer: [
          { fields: ['chatter'] }
        ],
      },
    }
  },
]
