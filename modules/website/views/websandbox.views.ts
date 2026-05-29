export const websandboxViews = [
  {
    id: 'websandbox.list', name: 'Sandboxes', model: 'WebSandbox', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'websandbox.list', name: 'Sandboxes', type: 'list', model: 'WebSandbox',
      fields: {
        name: { type: 'string', string: 'Name' },
        provider: { type: 'enum', string: 'Provider', widget: 'badge' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
        previewUrl: { type: 'string', string: 'Preview URL' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        expiresAt: { type: 'datetime', string: 'Expires' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'ready', name: 'Ready', domain: [['status','=','ready']], default: true },
        { id: 'failed', name: 'Failed', domain: [['status','=','failed']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['createdAt DESC'], limit: 50,
    }
  },
  {
    id: 'websandbox.form', name: 'Sandbox', model: 'WebSandbox', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'websandbox.form', name: 'Sandbox', type: 'form', model: 'WebSandbox', edit: true,
      fields: {
        name: { type: 'string', string: 'Name' },
        provider: { type: 'enum', string: 'Provider' },
        externalId: { type: 'string', string: 'External ID' },
        template: { type: 'string', string: 'Template' },
        status: { type: 'enum', string: 'Status' },
        previewUrl: { type: 'string', string: 'Preview URL' },
        devUrl: { type: 'string', string: 'Dev URL' },
        snapshotHash: { type: 'string', string: 'Snapshot Hash' },
        error: { type: 'text', string: 'Error' },
        ttlSeconds: { type: 'integer', string: 'TTL (s)' },
        lastActivityAt: { type: 'datetime', string: 'Last Activity' },
        expiresAt: { type: 'datetime', string: 'Expires At' },
        projectId: { type: 'many2one', string: 'Project', required: true, relation: 'web_projects' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'provider', 'status', 'externalId', 'projectId'] }
        ],
        tabs: [
          { name: 'URLs', groups: [
            { string: 'Live URLs', columns: 1, fields: ['previewUrl', 'devUrl'] },
          ]},
          { name: 'Lifecycle', groups: [
            { string: 'TTL', columns: 3, fields: ['ttlSeconds', 'lastActivityAt', 'expiresAt'] },
            { string: 'Error', columns: 1, fields: ['error'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Snapshot', columns: 2, fields: ['snapshotHash', 'template'] },
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
