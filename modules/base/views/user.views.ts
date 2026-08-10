export const userViews = [
  {
    id: 'user.list', name: 'Users', model: 'User', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'user.list', name: 'Users', type: 'list', model: 'User',
      fields: {
        avatar: { type: 'text', widget: 'image', string: 'Avatar', shape: 'circle' },
        username: { type: 'string', string: 'Username' },
        email: { type: 'email', string: 'Email' },
        displayName: { type: 'string', string: 'Display Name' },
        type: { type: 'enum', string: 'Type', widget: 'badge' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        departmentId: { type: 'many2one', string: 'Department', relation: 'hr_departments' },
        jobTitle: { type: 'string', string: 'Job Title' },
        lastLoginAt: { type: 'datetime', string: 'Last Login' },
      },
      search: true, create: true, edit: true, delete: true, export: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'inactive', name: 'Inactive', domain: [['status','=','inactive']] },
        { id: 'employees', name: 'Employees', domain: [['type','=','employee']] },
        { id: 'admins', name: 'Admins', domain: [['type','=','admin']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['displayName'], limit: 20,
    }
  },
  {
    id: 'user.form', name: 'User', model: 'User', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'user.form', name: 'User', type: 'form', model: 'User', edit: true,
      header: {
        actions: ['change_password'],
      },
      fields: {
        avatar: { type: 'text', widget: 'image', string: 'Avatar', shape: 'circle', size: 'lg' },
        username: { type: 'string', string: 'Username', required: true },
        email: { type: 'email', string: 'Email', required: true },
        password: { type: 'password', string: 'Password', readonly: true },
        firstName: { type: 'string', string: 'First Name', required: true },
        lastName: { type: 'string', string: 'Last Name', required: true },
        middleName: { type: 'string', string: 'Middle Name' },
        displayName: { type: 'string', string: 'Display Name' },
        phone: { type: 'phone', string: 'Phone' },
        alternatePhone: { type: 'phone', string: 'Alternate Phone' },
        dateOfBirth: { type: 'date', string: 'Date of Birth' },
        gender: { type: 'enum', string: 'Gender' },
        type: { type: 'enum', string: 'User Type', required: true },
        status: { type: 'enum', string: 'Status', required: true },
        companyId: { type: 'many2one', string: 'Default Company', relation: 'companies' },
        companyIds: { type: 'many2many', widget: 'many2many_tags', string: 'Allowed Companies', relation: 'companies', displayField: 'name', secondaryField: 'code' },
        departmentId: { type: 'many2one', string: 'Department', relation: 'hr_departments' },
        branchId: { type: 'many2one', string: 'Branch', relation: 'branches' },
        managerId: { type: 'many2one', string: 'Manager', relation: 'users' },
        employeeCode: { type: 'string', string: 'Employee Code' },
        jobTitle: { type: 'string', string: 'Job Title' },
        employmentType: { type: 'enum', string: 'Employment Type' },
        hireDate: { type: 'date', string: 'Hire Date' },
        languageId: { type: 'many2one', string: 'Language', relation: 'languages' },
        timezoneId: { type: 'many2one', string: 'Timezone', relation: 'timezones' },
        twoFactorEnabled: { type: 'boolean', string: 'Two-Factor Authentication' },
        chatter: { widget: 'chatter' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['avatar', 'username', 'email', 'type', 'status'] }
        ],
        tabs: [
          { name: 'Personal', groups: [
            { string: 'Name', columns: 2, fields: ['firstName', 'lastName', 'middleName', 'displayName'] },
            { string: 'Contact', columns: 2, fields: ['phone', 'alternatePhone'] },
            { string: 'Details', columns: 2, fields: ['dateOfBirth', 'gender'] },
          ]},
          { name: 'Organization', groups: [
            { string: 'Assignment', columns: 2, fields: ['companyId', 'departmentId', 'branchId', 'managerId'] },
            { string: 'Allowed Companies', columns: 1, fields: ['companyIds'] },
            { string: 'Employment', columns: 2, fields: ['employeeCode', 'jobTitle', 'employmentType', 'hireDate'] },
          ]},
          { name: 'Preferences', groups: [
            { columns: 2, fields: ['languageId', 'timezoneId'] },
          ]},
          { name: 'Security', groups: [
            { string: 'Password', columns: 2, fields: ['password'] },
            { string: 'Two-Factor', columns: 2, fields: ['twoFactorEnabled'] },
          ]},
        ],
        footer: [
          { fields: ['chatter'] }
        ],
      },
    }
  },
  {
    id: 'user.modal', name: 'My Account', model: 'User', type: 'modal', module: 'base', is_default: true,
    definition: {
      id: 'user.modal', name: 'My Account', type: 'modal', model: 'User', edit: true,
      fields: {
        firstName: { type: 'string', string: 'First Name', required: true },
        lastName: { type: 'string', string: 'Last Name', required: true },
        displayName: { type: 'string', string: 'Display Name' },
        email: { type: 'email', string: 'Email', required: true },
        phone: { type: 'phone', string: 'Phone' },
        jobTitle: { type: 'string', string: 'Job Title' },
        languageId: { type: 'many2one', string: 'Language', relation: 'languages' },
        timezoneId: { type: 'many2one', string: 'Timezone', relation: 'timezones' },
      },
      layout: {
        header: [
          { string: 'Personal', columns: 2, fields: ['firstName', 'lastName', 'displayName', 'email', 'phone', 'jobTitle'] },
          { string: 'Preferences', columns: 2, fields: ['languageId', 'timezoneId'] },
        ],
      },
    }
  },
]
