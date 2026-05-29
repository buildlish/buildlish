import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Yahya',
    code: 'yahya_root',
    icon: 'message-square-plus',
    sequence: 10,
    children: [
      { name: 'Yahya', code: 'yahya_home', icon: 'sparkles', sequence: 0, metadata: { component: 'yahya_assistant', fullPage: true } },
      { name: 'Channels', code: 'yahya_channels', icon: 'plug', sequence: 10, model: 'yahya_channels', view_type: 'list' },
      { name: 'Identities', code: 'yahya_identities', icon: 'user-check', sequence: 20, model: 'yahya_identities', view_type: 'list' },
      { name: 'Conversations', code: 'yahya_conversations', icon: 'messages-square', sequence: 30, model: 'yahya_conversations', view_type: 'list' },
      { name: 'Messages', code: 'yahya_messages', icon: 'message-square', sequence: 40, model: 'yahya_messages', view_type: 'list' },
    ],
  },
]

export default menus
