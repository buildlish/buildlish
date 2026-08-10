import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Membership',
    code: 'membership_main', icon: 'id-card', sequence: 10,
    children: [
      { name: 'Members',         code: 'mb_all',     model: 'MemMembership',   view_type: 'list',   icon: 'users',         sequence: 10 },
      { name: 'By state',        code: 'mb_kanban',  model: 'MemMembership',   view_id: 'memmembership.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'Expiring soon',   code: 'mb_expiring',model: 'MemMembership',   view_type: 'list',   icon: 'alarm-clock',   sequence: 14 },
      { name: 'Past due',        code: 'mb_past',    model: 'MemMembership',   view_type: 'list',   icon: 'alert-triangle',sequence: 16 },
      { name: 'Frozen',          code: 'mb_frozen',  model: 'MemMembership',   view_type: 'list',   icon: 'snowflake',     sequence: 18 },
      { name: 'Family groups',   code: 'mb_fams',    model: 'MemFamilyGroup',  view_type: 'list',   icon: 'users-2',       sequence: 20 },
      { name: 'Check-ins',       code: 'mb_checkins',model: 'MemCheckIn',      view_type: 'list',   icon: 'qr-code',       sequence: 30 },
      { name: 'Payments',        code: 'mb_pays',    model: 'MemPayment',      view_type: 'list',   icon: 'credit-card',   sequence: 40 },
    ],
  },
  {
    name: 'Setup',
    code: 'membership_setup', icon: 'settings-2', sequence: 90,
    children: [
      { name: 'Plans',    code: 'mb_plans',    model: 'MemPlan',    view_type: 'list', icon: 'award',     sequence: 10 },
      { name: 'Benefits', code: 'mb_benefits', model: 'MemBenefit', view_type: 'list', icon: 'sparkles',  sequence: 20 },
    ],
  },
]
