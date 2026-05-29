import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Composio',
    code: 'composio_root',
    icon: 'puzzle',
    sequence: 10,
    children: [
      { name: 'Toolkits', code: 'composio_toolkits', icon: 'box', sequence: 10, model: 'composio_toolkits', view_type: 'list' },
      { name: 'Connections', code: 'composio_connections', icon: 'link', sequence: 20, model: 'composio_connections', view_type: 'list' },
      { name: 'Credentials', code: 'composio_credentials', icon: 'key-round', sequence: 30, model: 'composio_credentials', view_type: 'list' },
    ],
  },
]

export default menus
