export const webthemeViews = [
  {
    id: 'webtheme.list', name: 'Themes', model: 'WebTheme', type: 'list', module: 'website', is_default: true,
    definition: {
      id: 'webtheme.list', name: 'Themes', type: 'list', model: 'WebTheme',
      fields: {
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        headerLayout: { type: 'enum', string: 'Header' },
        footerLayout: { type: 'enum', string: 'Footer' },
        isDefault: { type: 'boolean', string: 'Default' },
        status: { type: 'enum', string: 'Status', widget: 'badge' },
      },
      search: true, create: true, edit: true, delete: true,
      filters: [
        { id: 'active', name: 'Active', domain: [['status','=','active']], default: true },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['name'], limit: 20,
    }
  },
  {
    id: 'webtheme.form', name: 'Theme', model: 'WebTheme', type: 'form', module: 'website', is_default: true,
    definition: {
      id: 'webtheme.form', name: 'Theme', type: 'form', model: 'WebTheme', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code', required: true },
        description: { type: 'text', string: 'Description' },
        status: { type: 'enum', string: 'Status' },
        isDefault: { type: 'boolean', string: 'Default Theme' },
        projectId: { type: 'many2one', string: 'Project', relation: 'web_projects' },
        colors: { type: 'jsonb', string: 'Color Palette' },
        fonts: { type: 'jsonb', string: 'Font Configuration' },
        headerLayout: { type: 'enum', string: 'Header Layout' },
        footerLayout: { type: 'enum', string: 'Footer Layout' },
        logoUrl: { type: 'string', string: 'Logo URL' },
        faviconUrl: { type: 'string', string: 'Favicon URL' },
        customCss: { type: 'text', string: 'Custom CSS' },
        companyId: { type: 'many2one', string: 'Company', relation: 'companies' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'status', 'isDefault'] }
        ],
        tabs: [
          { name: 'General', groups: [
            { columns: 1, fields: ['description'] },
            { string: 'Branding', columns: 2, fields: ['logoUrl', 'faviconUrl', 'projectId', 'companyId'] },
          ]},
          { name: 'Colors & Fonts', groups: [
            { string: 'Color Palette', columns: 1, fields: ['colors'] },
            { string: 'Typography', columns: 1, fields: ['fonts'] },
          ]},
          { name: 'Layout', groups: [
            { columns: 2, fields: ['headerLayout', 'footerLayout'] },
          ]},
          { name: 'Advanced', groups: [
            { string: 'Custom Styles', columns: 1, fields: ['customCss'] },
          ]},
        ],
      },
    }
  },
]
