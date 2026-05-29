import type { MenuDefinition } from '@buildlish/core'

/**
 * Sales commission menu — surfaces under whichever app the host pins
 * via `menus_app`. The same menu nodes are also referenced from the
 * Sales module under its own "Commission" group, so this module's
 * standalone menu is a *secondary* surface (rep portal, payouts admin).
 */
export const menus: MenuDefinition[] = [
  {
    name: 'comm.menu.commission',
    code: 'commission_main',
    icon: 'badge-dollar-sign',
    sequence: 220,
    children: [
      { name: 'comm.menu.plans',        code: 'comm_plans',        model: 'CommissionPlan',       view_type: 'list',                                          icon: 'file-cog',    sequence: 10 },
      { name: 'comm.menu.plans_board',  code: 'comm_plans_board',  model: 'CommissionPlan',       view_id: 'commissionplan.kanban', view_type: 'kanban',     icon: 'columns',     sequence: 12 },
      { name: 'comm.menu.tiers',        code: 'comm_tiers',        model: 'CommissionTier',       view_type: 'list',                                          icon: 'bar-chart-3', sequence: 20 },
      { name: 'comm.menu.assignments',  code: 'comm_assignments',  model: 'CommissionAssignment', view_type: 'list',                                          icon: 'user-cog',    sequence: 30 },
      { name: 'comm.menu.accruals',     code: 'comm_accruals',     model: 'CommissionAccrual',    view_type: 'list',                                          icon: 'piggy-bank',  sequence: 40 },
      { name: 'comm.menu.accruals_board',code: 'comm_accruals_board', model: 'CommissionAccrual', view_id: 'commissionaccrual.kanban', view_type: 'kanban',  icon: 'columns',     sequence: 42 },
      { name: 'comm.menu.splits',       code: 'comm_splits',       model: 'CommissionSplit',      view_type: 'list',                                          icon: 'split',       sequence: 50 },
      { name: 'comm.menu.payouts',      code: 'comm_payouts',      model: 'CommissionPayout',     view_type: 'list',                                          icon: 'banknote',    sequence: 60 },
      { name: 'comm.menu.payouts_board',code: 'comm_payouts_board',model: 'CommissionPayout',     view_id: 'commissionpayout.kanban',  view_type: 'kanban',  icon: 'columns',     sequence: 62 },
    ],
  },
  {
    name: 'comm.menu.rep_portal',
    code: 'commission_rep_portal',
    icon: 'user-circle',
    sequence: 225,
    children: [
      { name: 'comm.menu.my_assignments', code: 'comm_my_assignments', model: 'CommissionAssignment', view_type: 'list', icon: 'user',        sequence: 10 },
      { name: 'comm.menu.my_accruals',    code: 'comm_my_accruals',    model: 'CommissionSplit',      view_type: 'list', icon: 'piggy-bank',  sequence: 20 },
      { name: 'comm.menu.my_payouts',     code: 'comm_my_payouts',     model: 'CommissionPayout',     view_type: 'list', icon: 'banknote',    sequence: 30 },
    ],
  },
]
