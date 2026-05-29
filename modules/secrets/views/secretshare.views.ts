export const secretshareViews = [
  {
    id: 'secretshare.list', name: 'Shares', model: 'SecretShare', type: 'list', module: 'secrets', is_default: true,
    definition: {
      id: 'secretshare.list', name: 'Shares', type: 'list', model: 'SecretShare',
      fields: {
        secretId: { type: 'many2one', string: 'Secret', relation: 'secrets' },
        granteeType: { type: 'enum', string: 'Grantee Type', widget: 'badge' },
        granteeId: { type: 'string', string: 'Grantee' },
        permission: { type: 'enum', string: 'Permission', widget: 'badge' },
        environment: { type: 'string', string: 'Env' },
        grantedAt: { type: 'datetime', string: 'Granted' },
        expiresAt: { type: 'datetime', string: 'Expires' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'revoked', name: 'Revoked', domain: [['status','=','revoked']] },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['grantedAt DESC'], limit: 50,
    }
  },
  {
    id: 'secretshare.form', name: 'Share', model: 'SecretShare', type: 'form', module: 'secrets', is_default: true,
    definition: {
      id: 'secretshare.form', name: 'Share', type: 'form', model: 'SecretShare', edit: true,
      fields: {
        secretId: { type: 'many2one', string: 'Secret', required: true, relation: 'secrets' },
        granteeType: { type: 'enum', string: 'Grantee Type', required: true },
        granteeId: { type: 'string', string: 'Grantee ID', required: true },
        permission: { type: 'enum', string: 'Permission', required: true },
        environment: { type: 'string', string: 'Environment' },
        grantedBy: { type: 'many2one', string: 'Granted By', relation: 'users' },
        grantedAt: { type: 'datetime', string: 'Granted At' },
        expiresAt: { type: 'datetime', string: 'Expires At' },
        status: { type: 'enum', string: 'Status' },
        revokedBy: { type: 'many2one', string: 'Revoked By', relation: 'users' },
        revokedAt: { type: 'datetime', string: 'Revoked At' },
        reason: { type: 'text', string: 'Reason' },
        metadata: { type: 'jsonb', string: 'Metadata' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['secretId', 'granteeType', 'granteeId', 'permission', 'status'] }
        ],
        tabs: [
          { name: 'Lifecycle', groups: [
            { string: 'Granted', columns: 2, fields: ['grantedBy', 'grantedAt'] },
            { string: 'Expiry', columns: 2, fields: ['expiresAt', 'environment'] },
            { string: 'Revocation', columns: 1, fields: ['revokedBy', 'revokedAt', 'reason'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Metadata', columns: 1, fields: ['metadata'] },
          ]},
        ],
      },
    }
  },
]
