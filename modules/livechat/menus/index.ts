import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Live Chat',
    code: 'livechat_main', icon: 'message-circle', sequence: 10,
    children: [
      { name: 'Inbox',          code: 'lc_inbox',  model: 'LcConversation', view_type: 'list',   icon: 'inbox',         sequence: 10 },
      { name: 'Pipeline',       code: 'lc_kanban', model: 'LcConversation', view_id: 'lcconversation.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'My chats',       code: 'lc_my',    model: 'LcConversation', view_type: 'list',   icon: 'user-check',    sequence: 14 },
      { name: 'Queued',         code: 'lc_queue', model: 'LcConversation', view_type: 'list',   icon: 'clock',         sequence: 16 },
      { name: 'Visitors',       code: 'lc_vis',   model: 'LcVisitor',      view_type: 'list',   icon: 'users',         sequence: 20 },
      { name: 'Online now',     code: 'lc_online',model: 'LcVisitor',      view_type: 'list',   icon: 'radio',         sequence: 22 },
      { name: 'Messages',       code: 'lc_msgs',  model: 'LcMessage',      view_type: 'list',   icon: 'message-square',sequence: 30 },
    ],
  },
  {
    name: 'Automation',
    code: 'livechat_auto', icon: 'bot', sequence: 20,
    children: [
      { name: 'Bot flows',    code: 'lc_bots',  model: 'LcBotFlow',     view_type: 'list', icon: 'bot',     sequence: 10 },
      { name: 'Flow steps',   code: 'lc_steps', model: 'LcBotFlowStep', view_type: 'list', icon: 'workflow',sequence: 20 },
      { name: 'Routing rules',code: 'lc_route', model: 'LcRoutingRule', view_type: 'list', icon: 'route',   sequence: 30 },
    ],
  },
  {
    name: 'Setup',
    code: 'livechat_setup', icon: 'settings-2', sequence: 90,
    children: [
      { name: 'Channels', code: 'lc_chans', model: 'LcChannel', view_type: 'list', icon: 'globe', sequence: 10 },
    ],
  },
]
