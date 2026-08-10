import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Privacy',
    code: 'gdpr_main', icon: 'shield-check', sequence: 10,
    children: [
      { name: 'DSAR queue',     code: 'gd_dsars',  model: 'GdprDataSubjectRequest', view_type: 'list',   icon: 'inbox',         sequence: 10 },
      { name: 'Pipeline',       code: 'gd_kanban', model: 'GdprDataSubjectRequest', view_id: 'gdprdatasubjectrequest.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'Overdue',        code: 'gd_due',    model: 'GdprDataSubjectRequest', view_type: 'list',   icon: 'alarm-clock',   sequence: 14 },
      { name: 'Breach log',     code: 'gd_brch',   model: 'GdprBreachLog',          view_type: 'list',   icon: 'alert-triangle',sequence: 30 },
      { name: 'Consent ledger', code: 'gd_cons',   model: 'GdprConsentRecord',      view_type: 'list',   icon: 'check-circle',  sequence: 40 },
    ],
  },
  {
    name: 'Governance',
    code: 'gdpr_gov', icon: 'book', sequence: 20,
    children: [
      { name: 'Data map (ROPA)',code: 'gd_map',  model: 'GdprDataMapEntry',  view_type: 'list', icon: 'map',         sequence: 10 },
      { name: 'Processors',     code: 'gd_proc', model: 'GdprDataProcessor', view_type: 'list', icon: 'building',    sequence: 20 },
      { name: 'DPIAs',          code: 'gd_dpia', model: 'GdprDpiaRecord',    view_type: 'list', icon: 'clipboard-check',sequence: 30 },
      { name: 'Retention rules',code: 'gd_ret',  model: 'GdprRetentionRule', view_type: 'list', icon: 'clock',       sequence: 40 },
    ],
  },
]
