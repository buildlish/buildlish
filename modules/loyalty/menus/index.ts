import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Loyalty',
    code: 'loyalty_main', icon: 'gift', sequence: 10,
    children: [
      { name: 'Members',     code: 'ly_members', model: 'LoyMember',      view_type: 'list',   icon: 'users',         sequence: 10 },
      { name: 'By tier',     code: 'ly_kanban',  model: 'LoyMember',      view_id: 'loymember.kanban', view_type: 'kanban', icon: 'columns', sequence: 12 },
      { name: 'Transactions',code: 'ly_txns',    model: 'LoyTransaction', view_type: 'list',   icon: 'list',          sequence: 20 },
      { name: 'Redemptions', code: 'ly_redemp',  model: 'LoyRedemption',  view_type: 'list',   icon: 'shopping-bag',  sequence: 30 },
      { name: 'Referrals',   code: 'ly_refs',    model: 'LoyReferral',    view_type: 'list',   icon: 'share-2',       sequence: 40 },
    ],
  },
  {
    name: 'Catalog',
    code: 'loyalty_catalog', icon: 'tag', sequence: 20,
    children: [
      { name: 'Rewards',    code: 'ly_rewards', model: 'LoyReward',    view_type: 'list', icon: 'gift',          sequence: 10 },
      { name: 'Earn rules', code: 'ly_earn',    model: 'LoyEarnRule',  view_type: 'list', icon: 'sparkles',      sequence: 20 },
    ],
  },
  {
    name: 'Setup',
    code: 'loyalty_setup', icon: 'settings-2', sequence: 90,
    children: [
      { name: 'Programs', code: 'ly_progs', model: 'LoyProgram', view_type: 'list', icon: 'award', sequence: 10 },
      { name: 'Tiers',    code: 'ly_tiers', model: 'LoyTier',    view_type: 'list', icon: 'crown', sequence: 20 },
    ],
  },
]
