export default {
  model: 'report_templates',
  noupdate: false,
  records: [
    {
      xmlid: 'report_user_list',
      name: 'User List Report',
      model: 'users',
      description: 'List of all users with department and status',
      category: 'Administration',
      isSystem: true,
      module: 'base',
      sortOrder: 1,
      definition: {
        model: 'users',
        columns: [
          { field: 'name', label: 'Name', format: 'string' },
          { field: 'email', label: 'Email', format: 'string' },
          { field: 'type', label: 'Type', format: 'string' },
          { field: 'status', label: 'Status', format: 'string' },
          { field: 'created_at', label: 'Created', format: 'date' },
        ],
        filters: [
          {
            field: 'status',
            label: 'Status',
            type: 'selection',
            options: [
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
              { value: 'suspended', label: 'Suspended' },
            ],
          },
          {
            field: 'type',
            label: 'Type',
            type: 'selection',
            options: [
              { value: 'admin', label: 'Admin' },
              { value: 'user', label: 'User' },
              { value: 'portal', label: 'Portal' },
            ],
          },
        ],
        orderBy: { name: 'asc' },
      },
    },
    {
      xmlid: 'report_company_directory',
      name: 'Company Directory',
      model: 'companies',
      description: 'Company listing with contact information',
      category: 'Master Data',
      isSystem: true,
      module: 'base',
      sortOrder: 2,
      definition: {
        model: 'companies',
        columns: [
          { field: 'name', label: 'Company Name', format: 'string' },
          { field: 'code', label: 'Code', format: 'string' },
          { field: 'type', label: 'Type', format: 'string' },
          { field: 'status', label: 'Status', format: 'string' },
          { field: 'email', label: 'Email', format: 'string' },
          { field: 'phone', label: 'Phone', format: 'string' },
          { field: 'industry', label: 'Industry', format: 'string' },
        ],
        filters: [
          {
            field: 'status',
            label: 'Status',
            type: 'selection',
            options: [
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ],
          },
        ],
        orderBy: { name: 'asc' },
      },
    },
  ],
}
