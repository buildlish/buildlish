export const providerViews = [
  {
    id: 'builderprovider.list', name: 'AI Providers', model: 'BuilderProvider', type: 'list', module: 'builder', is_default: true,
    definition: {
      id: 'builderprovider.list', name: 'AI Providers', type: 'list', model: 'BuilderProvider',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        provider: { type: 'enum', string: 'Provider', widget: 'badge' },
        model: { type: 'string', string: 'Model' },
        isDefault: { type: 'boolean', string: 'Default' },
        isActive: { type: 'boolean', string: 'Active' },
        totalRequests: { type: 'integer', string: 'Requests' },
        lastUsedAt: { type: 'datetime', string: 'Last Used' },
      },
      search: true, create: true, edit: true, delete: true,
      orderBy: ['sequence'], limit: 20,
    }
  },
  {
    id: 'builderprovider.form', name: 'AI Provider', model: 'BuilderProvider', type: 'form', module: 'builder', is_default: true,
    definition: {
      id: 'builderprovider.form', name: 'AI Provider', type: 'form', model: 'BuilderProvider', edit: true,
      header: {
        actions: ['test_provider', 'migrate_to_vault'],
      },
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        provider: { type: 'enum', string: 'Provider Type', required: true },
        model: { type: 'string', string: 'Model ID', required: true },
        // Plaintext input — automatically migrated to the vault on save.
        // After save the value is empty and `secretCode` points at the vault entry.
        apiKey: { type: 'password', string: 'API Key (paste to set)' },
        secretCode: { type: 'string', string: 'Vault Code', readonly: true },
        secretScope: { type: 'enum', string: 'Vault Scope' },
        baseUrl: { type: 'url', string: 'Base URL' },
        maxTokens: { type: 'integer', string: 'Max Tokens' },
        temperature: { type: 'decimal', string: 'Temperature' },
        isDefault: { type: 'boolean', string: 'Default Provider' },
        isActive: { type: 'boolean', string: 'Active' },
        sequence: { type: 'integer', string: 'Sequence' },
        headers: { type: 'json', string: 'Custom Headers' },
        options: { type: 'json', string: 'Provider Options' },
        totalRequests: { type: 'integer', string: 'Total Requests', readonly: true },
        totalTokensUsed: { type: 'integer', string: 'Total Tokens Used', readonly: true },
        lastUsedAt: { type: 'datetime', string: 'Last Used', readonly: true },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'provider', 'model'] }
        ],
        tabs: [
          { name: 'Configuration', groups: [
            { string: 'Authentication', columns: 2, fields: ['apiKey', 'baseUrl'] },
            { string: 'Vault', columns: 2, fields: ['secretCode', 'secretScope'] },
            { string: 'Parameters', columns: 2, fields: ['maxTokens', 'temperature', 'isDefault', 'isActive', 'sequence'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Custom Headers', columns: 1, fields: ['headers'] },
            { string: 'Options', columns: 1, fields: ['options'] },
          ]},
          { name: 'Usage', groups: [
            { string: 'Statistics', columns: 2, fields: ['totalRequests', 'totalTokensUsed', 'lastUsedAt'] },
          ]},
        ],
      },
    }
  },
]
