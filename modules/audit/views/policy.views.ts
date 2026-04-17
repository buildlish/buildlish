export const auditPolicyViews = [
  {
    id: 'audit_policy.list',
    name: 'Audit Policies',
    model: 'AuditPolicy',
    type: 'list',
    module: 'audit',
    is_default: true,
    definition: {
      id: 'audit_policy.list',
      name: 'Audit Policies',
      type: 'list',
      model: 'AuditPolicy',
      search: true,
      create: true,
      edit: true,
      delete: true,
      orderBy: ['sequence'],
      fields: {
        name: { type: 'string', string: 'Policy Name' },
        code: { type: 'string', string: 'Code' },
        targetModels: { type: 'string', string: 'Target Models' },
        auditCreate: { type: 'boolean', string: 'Create' },
        auditUpdate: { type: 'boolean', string: 'Update' },
        auditDelete: { type: 'boolean', string: 'Delete' },
        retentionDays: { type: 'integer', string: 'Retention (days)' },
        isActive: { type: 'boolean', string: 'Active' },
      },
      filters: [
        { id: 'active', name: 'Active', domain: [['isActive', '=', true]] },
        { id: 'with_retention', name: 'With Retention', domain: [['retentionDays', '>', 0]] },
      ],
    },
  },
  {
    id: 'audit_policy.form',
    name: 'Audit Policy',
    model: 'AuditPolicy',
    type: 'form',
    module: 'audit',
    is_default: true,
    definition: {
      id: 'audit_policy.form',
      name: 'Audit Policy',
      type: 'form',
      model: 'AuditPolicy',
      edit: true,
      fields: {
        name: { type: 'string', string: 'Policy Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        description: { type: 'text', string: 'Description' },
        targetModels: { type: 'text', string: 'Target Models', help: 'Comma-separated model names, or * for all' },
        auditCreate: { type: 'boolean', string: 'Audit Creates' },
        auditUpdate: { type: 'boolean', string: 'Audit Updates' },
        auditDelete: { type: 'boolean', string: 'Audit Deletes' },
        auditWorkflow: { type: 'boolean', string: 'Audit Workflow Changes' },
        auditRead: { type: 'boolean', string: 'Audit Reads' },
        retentionDays: { type: 'integer', string: 'Retention Period (days)', help: '0 = keep forever' },
        sensitiveFields: { type: 'json', string: 'Sensitive Fields' },
        maskedFields: { type: 'json', string: 'Masked Fields' },
        notifyOnDelete: { type: 'boolean', string: 'Notify on Delete' },
        notifyOnBulkChange: { type: 'boolean', string: 'Notify on Bulk Changes' },
        notifyEmail: { type: 'email', string: 'Notification Email' },
        isActive: { type: 'boolean', string: 'Active' },
        sequence: { type: 'integer', string: 'Sequence' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'targetModels', 'isActive'] },
        ],
        tabs: [
          {
            name: 'Audit Settings',
            groups: [
              { string: 'Actions to Audit', columns: 3, fields: ['auditCreate', 'auditUpdate', 'auditDelete', 'auditWorkflow', 'auditRead'] },
              { string: 'Retention', columns: 2, fields: ['retentionDays'] },
            ],
          },
          {
            name: 'Field Settings',
            groups: [
              { string: 'Field Configuration', columns: 1, fields: ['sensitiveFields', 'maskedFields'] },
            ],
          },
          {
            name: 'Notifications',
            groups: [
              { columns: 2, fields: ['notifyOnDelete', 'notifyOnBulkChange', 'notifyEmail'] },
            ],
          },
          {
            name: 'Details',
            groups: [
              { columns: 2, fields: ['description', 'sequence'] },
            ],
          },
        ],
      },
    },
  },
]
