import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Contacts',
    code: 'contacts_main',
    icon: 'users',
    sequence: 10,
    children: [
      { name: 'All contacts', code: 'contacts_all',       model: 'Contact', view_type: 'list', icon: 'user',          sequence: 10 },
      { name: 'Customers',    code: 'contacts_customers', model: 'Contact', view_type: 'list', icon: 'user-check',    sequence: 20 },
      { name: 'Vendors',      code: 'contacts_vendors',   model: 'Contact', view_type: 'list', icon: 'truck',         sequence: 30 },
      { name: 'Leads',        code: 'contacts_leads',     model: 'Contact', view_type: 'list', icon: 'user-plus',     sequence: 40 },
    ],
  },
  {
    name: 'Configuration',
    code: 'contacts_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Categories', code: 'contacts_categories', model: 'ContactCategory', view_type: 'list', icon: 'folder-tree', sequence: 10 },
      { name: 'Tags',       code: 'contacts_tags',       model: 'ContactTag',      view_type: 'list', icon: 'tags',         sequence: 20 },
    ],
  },
]
