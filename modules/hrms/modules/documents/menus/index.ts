import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Documents',
    code: 'hrdoc_main',
    icon: 'folder-open',
    sequence: 10,
    children: [
      { name: 'My documents',  code: 'hrdoc_my',       model: 'HrDocument',      view_type: 'list',   icon: 'file-text',     sequence: 10 },
      { name: 'All documents', code: 'hrdoc_all',      model: 'HrDocument',      view_type: 'kanban', icon: 'folder-open',   sequence: 20 },
      { name: 'Expiring soon', code: 'hrdoc_expiring', model: 'HrDocument',      view_type: 'list',   icon: 'alarm-clock',   sequence: 30 },
      { name: 'My requests',   code: 'hrdoc_my_req',   model: 'DocumentRequest', view_type: 'kanban', icon: 'inbox',         sequence: 40 },
      { name: 'All requests',  code: 'hrdoc_all_req',  model: 'DocumentRequest', view_type: 'list',   icon: 'list',          sequence: 50 },
      { name: 'Acknowledgements', code: 'hrdoc_acks',  model: 'DocumentAcknowledgement', view_type: 'list', icon: 'check-circle', sequence: 60 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hrdoc_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Categories', code: 'hrdoc_cats', model: 'DocumentCategory', view_type: 'list', icon: 'tag',  sequence: 10 },
      { name: 'Templates',  code: 'hrdoc_tpls', model: 'DocumentTemplate', view_type: 'list', icon: 'copy', sequence: 20 },
    ],
  },
]
