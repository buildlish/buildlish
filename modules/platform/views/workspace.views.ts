export const workspaceViews = [
  {
    id: 'workspace.list', name: 'Workspaces', model: 'Workspace', type: 'list', module: 'platform', is_default: true,
    definition: {
      id: 'workspace.list', name: 'Workspaces', type: 'list', model: 'Workspace',
      search: true, create: true, edit: true, delete: true,
      orderBy: ['name'],
      fields: {
        name:        { type: 'string',  string: 'Name' },
        slug:        { type: 'string',  string: 'Slug' },
        plan:        { type: 'enum',    string: 'Plan' },
        status:      { type: 'enum',    string: 'Status' },
        region:      { type: 'string',  string: 'Region' },
        ownerUserId: { type: 'many2one', string: 'Owner', reference: 'users' },
        createdAt:   { type: 'datetime', string: 'Created' },
      },
      filters: [
        { id: 'active',    name: 'Active',    domain: [['status', '=', 'active']] },
        { id: 'suspended', name: 'Suspended', domain: [['status', '=', 'suspended']] },
        { id: 'paid',      name: 'Paid',      domain: [['plan', '!=', 'free']] },
      ],
    },
  },
  {
    id: 'workspace.form', name: 'Workspace', model: 'Workspace', type: 'form', module: 'platform', is_default: true,
    definition: {
      id: 'workspace.form', name: 'Workspace', type: 'form', model: 'Workspace', edit: true,
      fields: {
        name:        { type: 'string',   string: 'Name', required: true },
        slug:        { type: 'string',   string: 'Slug', required: true, help: 'acme → acme.buildlish.app' },
        description: { type: 'text',     string: 'Description' },
        ownerUserId: { type: 'many2one', string: 'Owner', reference: 'users', required: true },
        plan:        { type: 'enum',     string: 'Plan' },
        status:      { type: 'enum',     string: 'Status' },
        region:      { type: 'string',   string: 'Region' },
        logoUrl:     { type: 'string',   string: 'Logo URL' },
        settings:    { type: 'json',     string: 'Settings' },
        metadata:    { type: 'json',     string: 'Metadata' },
      },
      layout: {
        header: [{ columns: 2, fields: ['name', 'slug', 'plan', 'status'] }],
        tabs: [
          { name: 'Identity', groups: [{ columns: 2, fields: ['ownerUserId', 'region', 'logoUrl', 'description'] }] },
          { name: 'Config',   groups: [{ columns: 1, fields: ['settings', 'metadata'] }] },
        ],
      },
    },
  },
]

export const workspaceMemberViews = [
  {
    id: 'workspace_member.list', name: 'Members', model: 'WorkspaceMember', type: 'list', module: 'platform', is_default: true,
    definition: {
      id: 'workspace_member.list', name: 'Members', type: 'list', model: 'WorkspaceMember',
      search: true, create: true, edit: true, delete: true,
      orderBy: ['joinedAt'],
      fields: {
        workspaceId: { type: 'many2one', string: 'Workspace', reference: 'platform_workspaces' },
        userId:      { type: 'many2one', string: 'User',      reference: 'users' },
        role:        { type: 'enum',     string: 'Role' },
        joinedAt:    { type: 'datetime', string: 'Joined' },
        lastSeenAt:  { type: 'datetime', string: 'Last seen' },
      },
      filters: [
        { id: 'owners', name: 'Owners', domain: [['role', '=', 'owner']] },
        { id: 'admins', name: 'Admins', domain: [['role', 'in', ['owner', 'admin']]] },
      ],
    },
  },
  {
    id: 'workspace_member.form', name: 'Member', model: 'WorkspaceMember', type: 'form', module: 'platform', is_default: true,
    definition: {
      id: 'workspace_member.form', name: 'Member', type: 'form', model: 'WorkspaceMember', edit: true,
      fields: {
        workspaceId:       { type: 'many2one', string: 'Workspace', reference: 'platform_workspaces', required: true },
        userId:            { type: 'many2one', string: 'User',      reference: 'users', required: true },
        role:              { type: 'enum',     string: 'Role', required: true },
        environmentScopes: { type: 'json',     string: 'Environment scopes', help: 'null = all environments' },
        invitedBy:         { type: 'many2one', string: 'Invited by', reference: 'users' },
        joinedAt:          { type: 'datetime', string: 'Joined at' },
      },
      layout: {
        header: [{ columns: 2, fields: ['workspaceId', 'userId', 'role'] }],
        tabs: [{ name: 'Access', groups: [{ columns: 1, fields: ['environmentScopes', 'invitedBy', 'joinedAt'] }] }],
      },
    },
  },
]

export const invitationViews = [
  {
    id: 'invitation.list', name: 'Invitations', model: 'Invitation', type: 'list', module: 'platform', is_default: true,
    definition: {
      id: 'invitation.list', name: 'Invitations', type: 'list', model: 'Invitation',
      search: true, create: true, edit: false, delete: true,
      orderBy: ['createdAt'],
      fields: {
        email:       { type: 'string',   string: 'Email' },
        workspaceId: { type: 'many2one', string: 'Workspace', reference: 'platform_workspaces' },
        role:        { type: 'enum',     string: 'Role' },
        status:      { type: 'enum',     string: 'Status' },
        expiresAt:   { type: 'datetime', string: 'Expires' },
        invitedBy:   { type: 'many2one', string: 'Invited by', reference: 'users' },
      },
      filters: [
        { id: 'pending',  name: 'Pending',  domain: [['status', '=', 'pending']] },
        { id: 'accepted', name: 'Accepted', domain: [['status', '=', 'accepted']] },
      ],
    },
  },
]
