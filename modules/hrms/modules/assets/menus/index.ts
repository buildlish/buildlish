import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Assets',
    code: 'hra_main',
    icon: 'package',
    sequence: 10,
    children: [
      { name: 'Assets',         code: 'hra_reg',        model: 'Asset',            view_type: 'kanban', icon: 'laptop',        sequence: 10 },
      { name: 'My assets',      code: 'hra_mine',       model: 'AssetAssignment',  view_type: 'kanban', icon: 'user',          sequence: 20 },
      { name: 'Assignments',    code: 'hra_assigns',    model: 'AssetAssignment',  view_type: 'list',   icon: 'send',          sequence: 30 },
      { name: 'Requests',       code: 'hra_reqs',       model: 'AssetRequest',     view_type: 'kanban', icon: 'inbox',         sequence: 40 },
      { name: 'Return due',     code: 'hra_ret',        model: 'AssetAssignment',  view_type: 'list',   icon: 'undo',          sequence: 50 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hra_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Categories',         code: 'hra_cats',   model: 'AssetCategory',          view_type: 'list', icon: 'tag',           sequence: 10 },
      { name: 'Provisioning rules', code: 'hra_rules',  model: 'AssetProvisioningRule',  view_type: 'list', icon: 'shield-check',  sequence: 20 },
    ],
  },
]
