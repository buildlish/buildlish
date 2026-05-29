import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Browser',
    code: 'browser_root',
    icon: 'globe',
    sequence: 10,
    children: [
      { name: 'Sessions', code: 'browser_sessions', icon: 'monitor', sequence: 10, model: 'browser_sessions', view_type: 'list' },
      { name: 'Action log', code: 'browser_action_logs', icon: 'list', sequence: 20, model: 'browser_action_logs', view_type: 'list' },
    ],
  },
]

export default menus
