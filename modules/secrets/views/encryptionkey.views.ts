export const encryptionkeyViews = [
  {
    id: 'encryptionkey.list', name: 'Encryption Keys', model: 'EncryptionKey', type: 'list', module: 'secrets', is_default: true,
    definition: {
      id: 'encryptionkey.list', name: 'Encryption Keys', type: 'list', model: 'EncryptionKey',
      fields: {
        alias: { type: 'string', string: 'Alias' },
        keyType: { type: 'enum', string: 'Type', widget: 'badge' },
        source: { type: 'enum', string: 'Source', widget: 'badge' },
        sourceRef: { type: 'string', string: 'Source Ref' },
        algorithm: { type: 'string', string: 'Algorithm' },
        rotatedAt: { type: 'datetime', string: 'Rotated' },
        isActive: { type: 'boolean', string: 'Active' },
        isDefault: { type: 'boolean', string: 'Default' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['isActive','=',true]], default: true },
        { id: 'retired', name: 'Retired', domain: [['retiredAt','!=',null]] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['isDefault DESC', 'alias'], limit: 50,
    }
  },
  {
    id: 'encryptionkey.form', name: 'Encryption Key', model: 'EncryptionKey', type: 'form', module: 'secrets', is_default: true,
    definition: {
      id: 'encryptionkey.form', name: 'Encryption Key', type: 'form', model: 'EncryptionKey', edit: true,
      fields: {
        alias: { type: 'string', string: 'Alias', required: true },
        description: { type: 'text', string: 'Description' },
        keyType: { type: 'enum', string: 'Key Type' },
        source: { type: 'enum', string: 'Source', required: true },
        sourceRef: { type: 'string', string: 'Source Reference' },
        // wrappedKey is only set for source='literal' (dev). Hidden in UI by default.
        wrappedKey: { type: 'text', string: 'Wrapped Key (literal)', widget: 'password' },
        algorithm: { type: 'string', string: 'Algorithm' },
        rotatedAt: { type: 'datetime', string: 'Rotated At' },
        retiredAt: { type: 'datetime', string: 'Retired At' },
        isActive: { type: 'boolean', string: 'Active' },
        isDefault: { type: 'boolean', string: 'Default' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['alias', 'keyType', 'source', 'algorithm', 'isActive', 'isDefault'] }
        ],
        tabs: [
          { name: 'Source', groups: [
            { string: 'Where the key bytes live', columns: 1, fields: ['sourceRef'] },
            { string: 'Description', columns: 1, fields: ['description'] },
          ]},
          { name: 'Literal', groups: [
            { string: '⚠ For local dev only — production should use env / KMS', columns: 1, fields: ['wrappedKey'] },
          ]},
          { name: 'Lifecycle', groups: [
            { string: 'Rotation', columns: 2, fields: ['rotatedAt', 'retiredAt'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
