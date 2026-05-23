export const customizationManifestViews = [
  {
    id: 'customization_manifest.list',
    name: 'Customization Manifests',
    model: 'CustomizationManifest',
    type: 'list',
    module: 'customization',
    is_default: true,
    definition: {
      id: 'customization_manifest.list',
      name: 'Customization Manifests',
      type: 'list',
      model: 'CustomizationManifest',
      search: true,
      create: true,
      edit: true,
      delete: true,
      orderBy: ['-priority', 'name'],
      fields: {
        name:            { type: 'string',  string: 'Name' },
        priority:        { type: 'integer', string: 'Priority' },
        active:          { type: 'boolean', string: 'Active' },
        scopeUserId:     { type: 'many2one', string: 'User',    reference: 'users' },
        scopeRoleId:     { type: 'many2one', string: 'Role',    reference: 'roles' },
        scopeCompanyId:  { type: 'many2one', string: 'Company', reference: 'companies' },
        scopeModuleCode: { type: 'string',  string: 'Module' },
        source:          { type: 'enum',    string: 'Source' },
        updatedAt:       { type: 'datetime', string: 'Updated' },
      },
      filters: [
        { id: 'active',         name: 'Active',         domain: [['active', '=', true]] },
        { id: 'inactive',       name: 'Paused',         domain: [['active', '=', false]] },
        { id: 'user_scoped',    name: 'User-scoped',    domain: [['scopeUserId', 'is not null', null]] },
        { id: 'role_scoped',    name: 'Role-scoped',    domain: [['scopeRoleId', 'is not null', null]] },
        { id: 'company_scoped', name: 'Company-scoped', domain: [['scopeCompanyId', 'is not null', null]] },
        { id: 'module_scoped',  name: 'Module-scoped',  domain: [['scopeModuleCode', 'is not null', null]] },
        { id: 'ai_generated',   name: 'AI-generated',   domain: [['source', '=', 'ai_generated']] },
      ],
    },
  },
  {
    id: 'customization_manifest.form',
    name: 'Customization Manifest',
    model: 'CustomizationManifest',
    type: 'form',
    module: 'customization',
    is_default: true,
    definition: {
      id: 'customization_manifest.form',
      name: 'Customization Manifest',
      type: 'form',
      model: 'CustomizationManifest',
      edit: true,
      fields: {
        name:            { type: 'string',   string: 'Name',         required: true },
        description:     { type: 'text',     string: 'Description' },
        priority:        { type: 'integer',  string: 'Priority',     help: '1000 = user · 500 = role · 300 = company · 100 = tenant · 50 = module' },
        active:          { type: 'boolean',  string: 'Active' },
        source:          { type: 'enum',     string: 'Source' },
        scopeUserId:     { type: 'many2one', string: 'User',         reference: 'users' },
        scopeRoleId:     { type: 'many2one', string: 'Role',         reference: 'roles' },
        scopeCompanyId:  { type: 'many2one', string: 'Company',      reference: 'companies' },
        scopeModuleCode: { type: 'string',   string: 'Module code' },
        tags:            { type: 'tags',     string: 'Tags', help: 'Press Enter to add a tag' },
        operations:      { type: 'json',     string: 'Operations',   help: 'JSON array of CustomizationOp entries' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'priority', 'active', 'source'] },
        ],
        tabs: [
          {
            name: 'Scope',
            groups: [
              { string: 'Apply to', columns: 2, fields: ['scopeUserId', 'scopeRoleId', 'scopeCompanyId', 'scopeModuleCode'] },
            ],
          },
          {
            name: 'Operations',
            groups: [
              { columns: 1, fields: ['operations'] },
            ],
          },
          {
            name: 'Metadata',
            groups: [
              { columns: 1, fields: ['description', 'tags'] },
            ],
          },
        ],
      },
    },
  },
]
