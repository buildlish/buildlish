import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'E-Sign',
    code: 'esign_main', icon: 'file-signature', sequence: 10,
    children: [
      { name: 'All envelopes', code: 'es_all',       model: 'EsignEnvelope', view_type: 'list',   icon: 'mail',          sequence: 10 },
      { name: 'Pipeline',      code: 'es_kanban',    model: 'EsignEnvelope', view_id: 'esignenvelope.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'Awaiting me',   code: 'es_my_inbox',  model: 'EsignSigner',   view_type: 'list',   icon: 'inbox',         sequence: 14 },
      { name: 'Sent by me',    code: 'es_sent',      model: 'EsignEnvelope', view_type: 'list',   icon: 'send',          sequence: 16 },
      { name: 'Completed',     code: 'es_completed', model: 'EsignEnvelope', view_type: 'list',   icon: 'check-circle',  sequence: 18 },
      { name: 'Expiring soon', code: 'es_expiring',  model: 'EsignEnvelope', view_type: 'list',   icon: 'alarm-clock',   sequence: 20 },
      { name: 'Signers',       code: 'es_signers',   model: 'EsignSigner',   view_type: 'list',   icon: 'users',         sequence: 30 },
      { name: 'Activity log',  code: 'es_events',    model: 'EsignSignatureEvent', view_type: 'list', icon: 'list-checks', sequence: 40 },
      { name: 'Certificates',  code: 'es_certs',     model: 'EsignCertificate', view_type: 'list', icon: 'badge-check',  sequence: 50 },
    ],
  },
  {
    name: 'Setup',
    code: 'esign_setup', icon: 'settings-2', sequence: 90,
    children: [
      { name: 'Templates', code: 'es_templates', model: 'EsignTemplate', view_type: 'list', icon: 'file-text', sequence: 10 },
      { name: 'Reminders', code: 'es_reminders', model: 'EsignReminder', view_type: 'list', icon: 'bell',      sequence: 20 },
    ],
  },
]
