export const personaViews = [
  {
    id: 'persona.list',
    name: 'Personas',
    model: 'Persona',
    type: 'list',
    module: 'personas',
    is_default: true,
    definition: {
      id: 'persona.list', name: 'Personas', type: 'list', model: 'Persona',
      search: true, create: true, edit: true, delete: true,
      orderBy: ['priority', 'code'],
      fields: {
        name:        { type: 'string',  string: 'Name' },
        code:        { type: 'string',  string: 'Code' },
        shellCode:   { type: 'string',  string: 'Shell' },
        subdomain:   { type: 'string',  string: 'Subdomain' },
        priority:    { type: 'integer', string: 'Priority' },
        parentCode:  { type: 'string',  string: 'Parent' },
        isActive:    { type: 'boolean', string: 'Active' },
      },
      filters: [
        { id: 'active',     name: 'Active',           domain: [['isActive', '=', true]] },
        { id: 'with_host',  name: 'Has subdomain',    domain: [['subdomain', 'is not null', null]] },
      ],
    },
  },
  {
    id: 'persona.form',
    name: 'Persona',
    model: 'Persona',
    type: 'form',
    module: 'personas',
    is_default: true,
    definition: {
      id: 'persona.form', name: 'Persona', type: 'form', model: 'Persona', edit: true,
      fields: {
        name:         { type: 'string',  string: 'Name', required: true },
        code:         { type: 'string',  string: 'Code', required: true,
                        help: 'Stable identifier. Referenced by menus, the component registry, and the shell registry.' },
        description:  { type: 'text',    string: 'Description' },
        parentCode:   { type: 'string',  string: 'Parent persona code',
                        help: 'Optional. This persona inherits view overrides and match rules from the parent chain.' },
        shellCode:    { type: 'string',  string: 'Shell code', required: true,
                        help: 'Matches a registration in PersonaShellRegistry (e.g. "admin", "portal", "kiosk").' },
        defaultRoute: { type: 'string',  string: 'Default route' },
        subdomain:    { type: 'string',  string: 'Subdomain',
                        help: 'Optional. {subdomain}.{tenant}.buildlish.com force-binds this persona.' },
        matchRules:   { type: 'json',    string: 'Match rules',
                        help: "Domain expression over user_context. Empty = match everyone (catch-all)." },
        priority:     { type: 'integer', string: 'Priority',
                        help: 'Lower = checked first.' },
        isActive:     { type: 'boolean', string: 'Active' },
        metadata:     { type: 'json',    string: 'Metadata' },
      },
      layout: {
        header: [{ columns: 2, fields: ['name', 'code', 'isActive', 'priority'] }],
        tabs: [
          {
            name: 'Behavior',
            groups: [
              { string: 'Shell',      columns: 2, fields: ['shellCode', 'defaultRoute', 'subdomain'] },
              { string: 'Match',      columns: 1, fields: ['matchRules'] },
              { string: 'Inheritance',columns: 1, fields: ['parentCode'] },
            ],
          },
          {
            name: 'Description',
            groups: [{ columns: 1, fields: ['description', 'metadata'] }],
          },
        ],
      },
    },
  },
]

export const personaDomainViews = [
  {
    id: 'persona_domain.list',
    name: 'Persona Domains',
    model: 'PersonaDomain',
    type: 'list',
    module: 'personas',
    is_default: true,
    definition: {
      id: 'persona_domain.list', name: 'Persona Domains', type: 'list', model: 'PersonaDomain',
      search: true, create: true, edit: true, delete: true,
      orderBy: ['domain'],
      fields: {
        domain:       { type: 'string',   string: 'Domain' },
        personaId:    { type: 'many2one', string: 'Persona', reference: 'personas' },
        status:       { type: 'enum',     string: 'Status' },
        tlsManagedBy: { type: 'enum',     string: 'TLS' },
        verifiedAt:   { type: 'datetime', string: 'Verified at' },
      },
      filters: [
        { id: 'active',    name: 'Active',     domain: [['status', '=', 'active']] },
        { id: 'pending',   name: 'Pending',    domain: [['status', 'in', ['pending', 'verifying']]] },
      ],
    },
  },
  {
    id: 'persona_domain.form',
    name: 'Persona Domain',
    model: 'PersonaDomain',
    type: 'form',
    module: 'personas',
    is_default: true,
    definition: {
      id: 'persona_domain.form', name: 'Persona Domain', type: 'form', model: 'PersonaDomain', edit: true,
      fields: {
        domain:           { type: 'string',   string: 'Domain', required: true },
        personaId:        { type: 'many2one', string: 'Persona', reference: 'personas', required: true },
        status:           { type: 'enum',     string: 'Status' },
        verificationToken:{ type: 'string',   string: 'Verification token' },
        verifiedAt:       { type: 'datetime', string: 'Verified at' },
        tlsManagedBy:     { type: 'enum',     string: 'TLS managed by' },
        redirectApex:     { type: 'boolean',  string: 'Redirect apex' },
        lastError:        { type: 'text',     string: 'Last error' },
        metadata:         { type: 'json',     string: 'Metadata' },
      },
      layout: {
        header: [{ columns: 2, fields: ['domain', 'personaId', 'status', 'tlsManagedBy'] }],
        tabs: [
          {
            name: 'Verification',
            groups: [
              { columns: 2, fields: ['verificationToken', 'verifiedAt', 'redirectApex', 'lastError'] },
            ],
          },
          {
            name: 'Metadata',
            groups: [{ columns: 1, fields: ['metadata'] }],
          },
        ],
      },
    },
  },
]
