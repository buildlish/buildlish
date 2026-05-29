/**
 * Default leave types. Tenants extend per country / company policy.
 * Annual day counts shown are common baselines, not legal advice.
 */
export default {
  model: 'ts_leave_types',
  noupdate: true,
  records: [
    { xmlid: 'timesheets.lt_vacation',   code: 'vacation',    name: 'Vacation',         icon: 'palmtree',  color: '#06b6d4', accrualKind: 'fixed',   annualDays: 21, maxBalanceDays: 30, carryoverDays: 10, isPaid: true,  requiresApproval: true,  requiresAttachment: false, minNoticeDays: 14, countsAsWorked: false, affectsPayroll: true,  sequence: 10, description: 'Standard annual leave' },
    { xmlid: 'timesheets.lt_sick',       code: 'sick',        name: 'Sick',             icon: 'thermometer', color: '#ef4444', accrualKind: 'fixed', annualDays: 10, maxBalanceDays: 30, carryoverDays: 0,  isPaid: true,  requiresApproval: false, requiresAttachment: true,  minNoticeDays: 0,  countsAsWorked: false, affectsPayroll: true,  sequence: 20, description: 'Self/family sickness — doctor note required > 3 days' },
    { xmlid: 'timesheets.lt_personal',   code: 'personal',    name: 'Personal',         icon: 'user',        color: '#a855f7', accrualKind: 'fixed', annualDays: 3,  maxBalanceDays: 5,  carryoverDays: 0,  isPaid: true,  requiresApproval: true,  requiresAttachment: false, minNoticeDays: 1,  countsAsWorked: false, affectsPayroll: true,  sequence: 30 },
    { xmlid: 'timesheets.lt_parental',   code: 'parental',    name: 'Parental',         icon: 'baby',        color: '#ec4899', accrualKind: 'fixed', annualDays: 90, maxBalanceDays: 90, carryoverDays: 0,  isPaid: true,  requiresApproval: true,  requiresAttachment: true,  minNoticeDays: 30, countsAsWorked: false, affectsPayroll: true,  sequence: 40, description: 'Maternity / paternity' },
    { xmlid: 'timesheets.lt_bereavement',code: 'bereavement', name: 'Bereavement',      icon: 'cloud-rain',  color: '#64748b', accrualKind: 'fixed', annualDays: 5,  maxBalanceDays: 5,  carryoverDays: 0,  isPaid: true,  requiresApproval: false, requiresAttachment: false, minNoticeDays: 0,  countsAsWorked: false, affectsPayroll: true,  sequence: 50 },
    { xmlid: 'timesheets.lt_unpaid',     code: 'unpaid',      name: 'Unpaid',           icon: 'wallet-x',    color: '#94a3b8', accrualKind: 'none',  isPaid: false, requiresApproval: true,  requiresAttachment: false, minNoticeDays: 7,  countsAsWorked: false, affectsPayroll: true,  sequence: 60 },
    { xmlid: 'timesheets.lt_jury',       code: 'jury_duty',   name: 'Jury duty',        icon: 'gavel',       color: '#f59e0b', accrualKind: 'none',  isPaid: true,  requiresApproval: false, requiresAttachment: true,  minNoticeDays: 0,  countsAsWorked: false, affectsPayroll: true,  sequence: 70 },
    { xmlid: 'timesheets.lt_unlimited',  code: 'unlimited',   name: 'Unlimited PTO',    icon: 'infinity',    color: '#22c55e', accrualKind: 'unlimited', isPaid: true, requiresApproval: true, requiresAttachment: false, minNoticeDays: 7, countsAsWorked: false, affectsPayroll: false, sequence: 80, description: 'For policies without per-year caps' },
    { xmlid: 'timesheets.lt_wfh',        code: 'wfh',         name: 'Work from home',   icon: 'home',        color: '#0ea5e9', accrualKind: 'none',  isPaid: true,  requiresApproval: false, requiresAttachment: false, minNoticeDays: 0,  countsAsWorked: true,  affectsPayroll: false, sequence: 90, description: 'Not deducted — informational only' },
  ],
}
