export const auditTrailViews = [
  {
    id: 'audit_trail.list',
    name: 'Audit Trail',
    model: 'AuditTrail',
    type: 'list',
    module: 'audit',
    is_default: true,
    definition: {
      id: 'audit_trail.list',
      name: 'Audit Trail',
      type: 'list',
      model: 'AuditTrail',
      search: true,
      create: false,
      edit: false,
      delete: false,
      orderBy: ['-timestamp'],
      fields: {
        timestamp: { type: 'datetime', string: 'Date' },
        model: { type: 'string', string: 'Model' },
        recordName: { type: 'string', string: 'Record' },
        action: {
          type: 'selection', string: 'Action', selection: [
            ['create', 'Created'],
            ['update', 'Updated'],
            ['delete', 'Deleted'],
            ['workflow', 'Workflow'],
          ],
        },
        userName: { type: 'string', string: 'User' },
        changes: { type: 'json', string: 'Changes' },
      },
      filters: [
        { id: 'creates', name: 'Creates', domain: [['action', '=', 'create']] },
        { id: 'updates', name: 'Updates', domain: [['action', '=', 'update']] },
        { id: 'deletes', name: 'Deletes', domain: [['action', '=', 'delete']] },
        { id: 'workflow', name: 'Workflow', domain: [['action', '=', 'workflow']] },
      ],
    },
  },
  {
    id: 'audit_trail.form',
    name: 'Audit Entry',
    model: 'AuditTrail',
    type: 'form',
    module: 'audit',
    is_default: true,
    definition: {
      id: 'audit_trail.form',
      name: 'Audit Entry',
      type: 'form',
      model: 'AuditTrail',
      edit: false,
      fields: {
        timestamp: { type: 'datetime', string: 'Date' },
        model: { type: 'string', string: 'Model' },
        recordId: { type: 'string', string: 'Record ID' },
        recordName: { type: 'string', string: 'Record Name' },
        action: {
          type: 'selection', string: 'Action', selection: [
            ['create', 'Created'],
            ['update', 'Updated'],
            ['delete', 'Deleted'],
            ['workflow', 'Workflow'],
          ],
        },
        userName: { type: 'string', string: 'User' },
        userId: { type: 'string', string: 'User ID' },
        module: { type: 'string', string: 'Module' },
        ipAddress: { type: 'string', string: 'IP Address' },
        changes: { type: 'json', string: 'Changes' },
        metadata: { type: 'json', string: 'Metadata' },
      },
      layout: {
        header: [
          {
            columns: 2,
            fields: ['timestamp', 'action', 'model', 'recordName', 'userName', 'module'],
          },
        ],
        tabs: [
          {
            name: 'Changes',
            groups: [
              { columns: 1, fields: ['changes'] },
            ],
          },
          {
            name: 'Details',
            groups: [
              { string: 'Record', columns: 2, fields: ['recordId', 'recordName'] },
              { string: 'Context', columns: 2, fields: ['userId', 'ipAddress', 'metadata'] },
            ],
          },
        ],
      },
    },
  },
]
