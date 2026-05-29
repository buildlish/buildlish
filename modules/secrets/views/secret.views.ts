export const secretViews = [
  {
    id: 'secret.list', name: 'Secrets', model: 'Secret', type: 'list', module: 'secrets', is_default: true,
    definition: {
      id: 'secret.list', name: 'Secrets', type: 'list', model: 'Secret',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        secretType: { type: 'enum', string: 'Type', widget: 'badge' },
        provider: { type: 'string', string: 'Provider' },
        scope: { type: 'enum', string: 'Scope', widget: 'badge' },
        environment: { type: 'string', string: 'Env' },
        valuePreview: { type: 'string', string: 'Value' },
        expiresAt: { type: 'datetime', string: 'Expires' },
        lastUsedAt: { type: 'datetime', string: 'Last Used' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'expiring', name: 'Expiring', domain: [['expiresAt','!=',null]] },
        { id: 'revoked', name: 'Revoked', domain: [['status','=','revoked']] },
        { id: 'system', name: 'System', domain: [['scope','=','system']] },
        { id: 'company', name: 'Company', domain: [['scope','=','company']] },
        { id: 'personal', name: 'Personal', domain: [['scope','=','user']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['provider', 'name'], limit: 50,
    }
  },
  {
    id: 'secret.form', name: 'Secret', model: 'Secret', type: 'form', module: 'secrets', is_default: true,
    definition: {
      id: 'secret.form', name: 'Secret', type: 'form', model: 'Secret', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        description: { type: 'text', string: 'Description' },
        secretType: { type: 'enum', string: 'Type', required: true },
        provider: { type: 'string', string: 'Provider' },
        environment: { type: 'string', string: 'Environment' },
        scope: { type: 'enum', string: 'Scope', required: true },
        vaultId: { type: 'many2one', string: 'Vault', relation: 'secret_vaults' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        userId: { type: 'many2one', string: 'User', relation: 'users' },
        projectId: { type: 'string', string: 'Project ID' },
        moduleCode: { type: 'string', string: 'Module Code' },
        // ⚠ widget=password masks the input; the API decrypts/encrypts on write
        encryptedValue: { type: 'text', string: 'Value', widget: 'password', required: true },
        valuePreview: { type: 'string', string: 'Preview' },
        expiresAt: { type: 'datetime', string: 'Expires At' },
        rotateAfterDays: { type: 'integer', string: 'Rotate After (days)' },
        lastUsedAt: { type: 'datetime', string: 'Last Used' },
        lastRotatedAt: { type: 'datetime', string: 'Last Rotated' },
        accessCount: { type: 'integer', string: 'Access Count' },
        tags: { type: 'jsonb', string: 'Tags' },
        status: { type: 'enum', string: 'Status' },
        createdBy: { type: 'many2one', string: 'Created By', relation: 'users' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'secretType', 'provider', 'environment', 'status'] }
        ],
        tabs: [
          { name: 'Value', groups: [
            { string: 'Encrypted Value', columns: 1, fields: ['encryptedValue'] },
            { string: 'Preview', columns: 2, fields: ['valuePreview'] },
          ]},
          { name: 'Scope', groups: [
            { string: 'Where this secret lives', columns: 2, fields: ['scope', 'vaultId'] },
            { string: 'Owners', columns: 2, fields: ['companyId', 'userId', 'projectId', 'moduleCode'] },
          ]},
          { name: 'Rotation', groups: [
            { string: 'Lifecycle', columns: 2, fields: ['expiresAt', 'rotateAfterDays', 'lastRotatedAt'] },
            { string: 'Usage', columns: 2, fields: ['lastUsedAt', 'accessCount'] },
          ]},
          { name: 'About', groups: [
            { string: 'Description', columns: 1, fields: ['description'] },
            { string: 'Tags', columns: 1, fields: ['tags'] },
            { string: 'Created By', columns: 2, fields: ['createdBy'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
