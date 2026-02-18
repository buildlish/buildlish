export const userViews = [
  {
    id: 'user.list', name: 'Users', model: 'User', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'user.list', name: 'Users', type: 'list', model: 'User',
      fields: {
        username: { type: 'string', string: 'Username' },
        email: { type: 'email', string: 'Email' },
        displayName: { type: 'string', string: 'Display Name' },
        type: { type: 'selection', string: 'Type', widget: 'badge', selection: [['employee','Employee'],['customer','Customer'],['vendor','Vendor'],['partner','Partner'],['admin','Admin'],['system','System']] },
        status: { type: 'selection', string: 'Status', widget: 'badge', selection: [['active','Active'],['inactive','Inactive'],['suspended','Suspended'],['pending','Pending'],['blocked','Blocked']] },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        departmentId: { type: 'many2one', string: 'Department', relation: 'departments' },
        jobTitle: { type: 'string', string: 'Job Title' },
        lastLoginAt: { type: 'datetime', string: 'Last Login' },
      },
      search: true, create: true, edit: true, delete: true,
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
      fields: {
        username: { type: 'string', string: 'Username', required: true },
        email: { type: 'email', string: 'Email', required: true },
        password: { type: 'password', string: 'Password', required: true },
        firstName: { type: 'string', string: 'First Name', required: true },
        lastName: { type: 'string', string: 'Last Name', required: true },
        middleName: { type: 'string', string: 'Middle Name' },
        displayName: { type: 'string', string: 'Display Name' },
        phone: { type: 'phone', string: 'Phone' },
        alternatePhone: { type: 'phone', string: 'Alternate Phone' },
        dateOfBirth: { type: 'date', string: 'Date of Birth' },
        gender: { type: 'selection', string: 'Gender', selection: [['male','Male'],['female','Female'],['other','Other'],['prefer_not_to_say','Prefer not to say']] },
        type: { type: 'selection', string: 'User Type', required: true, selection: [['employee','Employee'],['customer','Customer'],['vendor','Vendor'],['partner','Partner'],['admin','Admin'],['system','System']] },
        status: { type: 'selection', string: 'Status', required: true, selection: [['active','Active'],['inactive','Inactive'],['suspended','Suspended'],['pending','Pending'],['blocked','Blocked']] },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        departmentId: { type: 'many2one', string: 'Department', relation: 'departments' },
        branchId: { type: 'many2one', string: 'Branch', relation: 'branches' },
        managerId: { type: 'many2one', string: 'Manager', relation: 'users' },
        employeeCode: { type: 'string', string: 'Employee Code' },
        jobTitle: { type: 'string', string: 'Job Title' },
        employmentType: { type: 'selection', string: 'Employment Type', selection: [['full_time','Full Time'],['part_time','Part Time'],['contract','Contract'],['intern','Intern'],['consultant','Consultant']] },
        hireDate: { type: 'date', string: 'Hire Date' },
        language: { type: 'string', string: 'Language' },
        timezone: { type: 'string', string: 'Timezone' },
        currency: { type: 'string', string: 'Currency' },
        twoFactorEnabled: { type: 'boolean', string: 'Two-Factor Authentication' },
        chatter: { widget: 'chatter' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['username', 'email', 'password', 'type', 'status'] }
        ],
        tabs: [
          { name: 'Personal', groups: [
            { string: 'Name', columns: 2, fields: ['firstName', 'lastName', 'middleName', 'displayName'] },
            { string: 'Contact', columns: 2, fields: ['phone', 'alternatePhone'] },
            { string: 'Details', columns: 2, fields: ['dateOfBirth', 'gender'] },
          ]},
          { name: 'Organization', groups: [
            { string: 'Assignment', columns: 2, fields: ['companyId', 'departmentId', 'branchId', 'managerId'] },
            { string: 'Employment', columns: 2, fields: ['employeeCode', 'jobTitle', 'employmentType', 'hireDate'] },
          ]},
          { name: 'Preferences', groups: [
            { columns: 2, fields: ['language', 'timezone', 'currency'] },
          ]},
          { name: 'Security', groups: [
            { columns: 2, fields: ['twoFactorEnabled'] },
          ]},
        ],
        footer: [
          { fields: ['chatter'] }
        ],
      },
    }
  },
]
