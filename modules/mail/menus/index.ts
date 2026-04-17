import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Discuss',
    code: 'discuss_home',
    icon: 'message-circle',
    sequence: 1,
    metadata: { component: 'discuss_page' },
  },
  {
    name: 'Messaging',
    code: 'mail_messaging',
    icon: 'message-circle',
    sequence: 35,
    metadata: { defaultOpen: false },
    children: [
      { name: 'Channels', code: 'mail_channels', model: 'MailChannel', view_id: 'mailchannel.list', view_type: 'list', icon: 'hash', sequence: 1 },
      { name: 'Messages', code: 'mail_messages', model: 'MailMessage', view_id: 'mailmessage.list', view_type: 'list', icon: 'mail', sequence: 2 },
    ],
  },
]
