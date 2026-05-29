export const secretvaultViews = [
  {
    id: 'secretvault.list', name: 'Vaults', model: 'SecretVault', type: 'list', module: 'secrets', is_default: true,
    definition: {
      id: 'secretvault.list', name: 'Vaults', type: 'list', model: 'SecretVault',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        vaultType: { type: 'enum', string: 'Type', widget: 'badge' },
        environment: { type: 'string', string: 'Env' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        userId: { type: 'many2one', string: 'User', relation: 'users' },
        moduleCode: { type: 'string', string: 'Module' },
        requireRotation: { type: 'boolean', string: 'Rotation' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['vaultType', 'name'], limit: 50,
    }
  },
  {
    id: 'secretvault.form', name: 'Vault', model: 'SecretVault', type: 'form', module: 'secrets', is_default: true,
    definition: {
      id: 'secretvault.form', name: 'Vault', type: 'form', model: 'SecretVault', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        description: { type: 'text', string: 'Description' },
        vaultType: { type: 'enum', string: 'Vault Type', required: true },
        encryptionKeyId: { type: 'many2one', string: 'Encryption Key', relation: 'encryption_keys' },
        environment: { type: 'string', string: 'Environment' },
        moduleCode: { type: 'string', string: 'Module Code' },
        defaultExpiryDays: { type: 'integer', string: 'Default Expiry (days)' },
        requireRotation: { type: 'boolean', string: 'Require Rotation' },
        rotationDays: { type: 'integer', string: 'Rotation Days' },
        requireApprovalToRead: { type: 'boolean', string: 'Require Approval to Read' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
        userId: { type: 'many2one', string: 'User', relation: 'users' },
        isSystem: { type: 'boolean', string: 'System Vault' },
        status: { type: 'enum', string: 'Status' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'vaultType', 'environment', 'status'] }
        ],
        tabs: [
          { name: 'Scope', groups: [
            { string: 'Ownership', columns: 2, fields: ['companyId', 'userId', 'moduleCode'] },
          ]},
          { name: 'Policy', groups: [
            { string: 'Expiry', columns: 2, fields: ['defaultExpiryDays', 'rotationDays'] },
            { string: 'Controls', columns: 2, fields: ['requireRotation', 'requireApprovalToRead', 'isSystem'] },
          ]},
          { name: 'Crypto', groups: [
            { string: 'Encryption Key', columns: 1, fields: ['encryptionKeyId'] },
          ]},
          { name: 'About', groups: [
            { string: 'Description', columns: 1, fields: ['description'] },
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
