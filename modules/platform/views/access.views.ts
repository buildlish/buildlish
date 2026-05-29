export const domainViews = [
  {
    id: 'platform_domain.list', name: 'Domains', model: 'Domain', type: 'list', module: 'platform', is_default: true,
    definition: {
      id: 'platform_domain.list', name: 'Domains', type: 'list', model: 'Domain',
      search: true, create: true, edit: true, delete: true,
      orderBy: ['hostname'],
      fields: {
        hostname:      { type: 'string',   string: 'Host' },
        environmentId: { type: 'many2one', string: 'Environment', reference: 'platform_environments' },
        status:        { type: 'enum',     string: 'Status' },
        isPrimary:     { type: 'boolean',  string: 'Primary' },
        tlsManagedBy:  { type: 'enum',     string: 'TLS' },
        verifiedAt:    { type: 'datetime', string: 'Verified' },
      },
      filters: [
        { id: 'active',  name: 'Active',  domain: [['status', '=', 'active']] },
        { id: 'pending', name: 'Pending', domain: [['status', 'in', ['pending', 'verifying']]] },
      ],
    },
  },
  {
    id: 'platform_domain.form', name: 'Domain', model: 'Domain', type: 'form', module: 'platform', is_default: true,
    definition: {
      id: 'platform_domain.form', name: 'Domain', type: 'form', model: 'Domain', edit: true,
      fields: {
        hostname:          { type: 'string',   string: 'Host', required: true },
        environmentId:     { type: 'many2one', string: 'Environment', reference: 'platform_environments', required: true },
        isPrimary:         { type: 'boolean',  string: 'Primary' },
        status:            { type: 'enum',     string: 'Status' },
        verificationToken: { type: 'string',   string: 'Verification token' },
        verifiedAt:        { type: 'datetime', string: 'Verified at' },
        tlsManagedBy:      { type: 'enum',     string: 'TLS managed by' },
        tlsCertExpiresAt:  { type: 'datetime', string: 'TLS expires' },
        lastError:         { type: 'text',     string: 'Last error' },
      },
      layout: {
        header: [{ columns: 3, fields: ['hostname', 'environmentId', 'status', 'isPrimary', 'tlsManagedBy'] }],
        tabs: [{
          name: 'Verification',
          groups: [{ columns: 2, fields: ['verificationToken', 'verifiedAt', 'tlsCertExpiresAt', 'lastError'] }],
        }],
      },
    },
  },
]

export const apiKeyViews = [
  {
    id: 'api_key.list', name: 'API keys', model: 'ApiKey', type: 'list', module: 'platform', is_default: true,
    definition: {
      id: 'api_key.list', name: 'API keys', type: 'list', model: 'ApiKey',
      search: true, create: true, edit: false, delete: true,
      orderBy: ['createdAt'],
      fields: {
        name:          { type: 'string',   string: 'Name' },
        tokenPrefix:   { type: 'string',   string: 'Prefix' },
        workspaceId:   { type: 'many2one', string: 'Workspace', reference: 'platform_workspaces' },
        environmentId: { type: 'many2one', string: 'Environment', reference: 'platform_environments' },
        status:        { type: 'enum',     string: 'Status' },
        lastUsedAt:    { type: 'datetime', string: 'Last used' },
        expiresAt:     { type: 'datetime', string: 'Expires' },
      },
      filters: [
        { id: 'active',  name: 'Active',  domain: [['status', '=', 'active']] },
        { id: 'revoked', name: 'Revoked', domain: [['status', '=', 'revoked']] },
      ],
    },
  },
]
