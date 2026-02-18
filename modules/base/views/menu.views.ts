export const menuViews = [
  {
    id: 'menu.list', name: 'Menus', model: 'Menu', type: 'list', module: 'base', is_default: true,
    definition: {
      id: 'menu.list', name: 'Menus', type: 'list', model: 'Menu',
      fields: {
        icon: { type: 'string', string: 'Icon' },
        name: { type: 'string', string: 'Name' },
        code: { type: 'string', string: 'Code' },
        type: { type: 'selection', string: 'Type', widget: 'badge', selection: [['menu','Menu'],['action','Action'],['separator','Separator'],['group','Group']] },
        app_id: { type: 'many2one', string: 'App', relation: 'apps' },
        parent_id: { type: 'many2one', string: 'Parent', relation: 'menus' },
        model: { type: 'string', string: 'Model' },
        sequence: { type: 'integer', string: 'Sequence' },
        is_active: { type: 'boolean', string: 'Active' },
      },
      search: true, create: true, edit: true, delete: true, limit: 50,
      filters: [
        { id: 'active', name: 'Active', domain: [['is_active','=',true]], default: true },
        { id: 'all', name: 'All', domain: [] },
      ],
      orderBy: ['sequence'],
    }
  },
  {
    id: 'menu.form', name: 'Menu', model: 'Menu', type: 'form', module: 'base', is_default: true,
    definition: {
      id: 'menu.form', name: 'Menu', type: 'form', model: 'Menu', edit: true,
      fields: {
        name: { type: 'string', string: 'Name', required: true },
        code: { type: 'string', string: 'Code' },
        description: { type: 'text', string: 'Description' },
        app_id: { type: 'many2one', string: 'App', relation: 'apps' },
        parent_id: { type: 'many2one', string: 'Parent Menu', relation: 'menus' },
        type: { type: 'selection', string: 'Type', selection: [['menu','Menu'],['action','Action'],['separator','Separator'],['group','Group']] },
        action_type: { type: 'selection', string: 'Action Type', selection: [['view','View'],['url','URL'],['function','Function'],['report','Report'],['wizard','Wizard']] },
        icon: { type: 'string', string: 'Icon' },
        model: { type: 'string', string: 'Model' },
        view_id: { type: 'string', string: 'View ID' },
        view_type: { type: 'string', string: 'View Type' },
        url: { type: 'url', string: 'URL' },
        sequence: { type: 'integer', string: 'Sequence' },
        level: { type: 'integer', string: 'Level' },
        is_active: { type: 'boolean', string: 'Active' },
        is_visible: { type: 'boolean', string: 'Visible' },
        is_mobile: { type: 'boolean', string: 'Mobile' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'code', 'type', 'icon', 'is_active', 'sequence'] }
        ],
        tabs: [
          { name: 'Navigation', groups: [
            { string: 'Hierarchy', columns: 2, fields: ['app_id', 'parent_id', 'level'] },
            { string: 'Action', columns: 2, fields: ['action_type', 'model', 'view_id', 'view_type'] },
          ]},
          { name: 'Advanced', groups: [
            { columns: 2, fields: ['url', 'is_visible', 'is_mobile'] },
            { columns: 1, fields: ['description'] },
          ]},
        ],
      },
    }
  },
]
