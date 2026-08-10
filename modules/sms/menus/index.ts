import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Messaging',
    code: 'sms_main', icon: 'smartphone', sequence: 10,
    children: [
      { name: 'Inbox',           code: 'sm_conv',   model: 'SmsConversation',     view_type: 'list',   icon: 'inbox',         sequence: 10 },
      { name: 'Pipeline',        code: 'sm_kanban', model: 'SmsConversation',     view_id: 'smsconversation.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'Messages',        code: 'sm_msgs',   model: 'SmsMessage',          view_type: 'list',   icon: 'message-square',sequence: 20 },
      { name: 'Failed',          code: 'sm_fail',   model: 'SmsMessage',          view_type: 'list',   icon: 'alert-triangle',sequence: 22 },
      { name: 'Delivery receipts',code:'sm_dlr',    model: 'SmsDeliveryReceipt',  view_type: 'list',   icon: 'check-circle',  sequence: 30 },
    ],
  },
  {
    name: 'Compliance',
    code: 'sms_comp', icon: 'shield', sequence: 20,
    children: [
      { name: 'Opt-outs', code: 'sm_opt', model: 'SmsOptOut', view_type: 'list', icon: 'slash', sequence: 10 },
    ],
  },
  {
    name: 'Setup',
    code: 'sms_setup', icon: 'settings-2', sequence: 90,
    children: [
      { name: 'Providers', code: 'sm_prov', model: 'SmsProvider', view_type: 'list', icon: 'plug',     sequence: 10 },
      { name: 'Numbers',   code: 'sm_num',  model: 'SmsNumber',   view_type: 'list', icon: 'hash',     sequence: 20 },
      { name: 'Templates', code: 'sm_tpl',  model: 'SmsTemplate', view_type: 'list', icon: 'file-text',sequence: 30 },
    ],
  },
]
