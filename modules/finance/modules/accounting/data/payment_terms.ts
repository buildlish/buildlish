/**
 * Universal payment terms — common around the world.
 * `schedule` is an array of `{ days, percent }` instalments.
 * Tenants extend with country/customer-specific terms.
 */
export default {
  model: 'acc_payment_terms',
  noupdate: true,
  records: [
    { xmlid: 'acc.pt_immediate', code: 'immediate',  name: 'Immediate',           description: 'Due on receipt',          schedule: [{ days: 0,  percent: 100 }],                    isDefaultSales: false, isDefaultPurchase: false, sequence: 10 },
    { xmlid: 'acc.pt_net7',      code: 'net7',       name: 'Net 7',               description: 'Due in 7 days',           schedule: [{ days: 7,  percent: 100 }],                    sequence: 20 },
    { xmlid: 'acc.pt_net15',     code: 'net15',      name: 'Net 15',              description: 'Due in 15 days',          schedule: [{ days: 15, percent: 100 }],                    sequence: 30 },
    { xmlid: 'acc.pt_net30',     code: 'net30',      name: 'Net 30',              description: 'Due in 30 days',          schedule: [{ days: 30, percent: 100 }],                    isDefaultSales: true,  isDefaultPurchase: true,  sequence: 40 },
    { xmlid: 'acc.pt_net45',     code: 'net45',      name: 'Net 45',              description: 'Due in 45 days',          schedule: [{ days: 45, percent: 100 }],                    sequence: 50 },
    { xmlid: 'acc.pt_net60',     code: 'net60',      name: 'Net 60',              description: 'Due in 60 days',          schedule: [{ days: 60, percent: 100 }],                    sequence: 60 },
    { xmlid: 'acc.pt_net90',     code: 'net90',      name: 'Net 90',              description: 'Due in 90 days',          schedule: [{ days: 90, percent: 100 }],                    sequence: 70 },
    { xmlid: 'acc.pt_eom',       code: 'end_month',  name: 'End of month',        description: 'Due at month-end',        schedule: [{ days: 30, percent: 100, endOfMonth: true }],  sequence: 80 },
    { xmlid: 'acc.pt_eom_15',    code: 'eom_15',     name: '15 days end of month',description: '15 days after EOM',        schedule: [{ days: 45, percent: 100, endOfMonth: true }],  sequence: 81 },
    { xmlid: 'acc.pt_30_60',     code: '30_60',      name: '50% in 30, 50% in 60',description: 'Split instalment',        schedule: [{ days: 30, percent: 50 }, { days: 60, percent: 50 }], sequence: 90 },
    { xmlid: 'acc.pt_advance',   code: 'advance',    name: '100% advance',        description: 'Pre-payment required',    schedule: [{ days: -1, percent: 100 }],                    sequence: 100 },
    { xmlid: 'acc.pt_50_advance',code: '50_advance', name: '50% advance, 50% on delivery', description: 'Common for custom orders', schedule: [{ days: -1, percent: 50 }, { days: 0, percent: 50 }], sequence: 110 },
    { xmlid: 'acc.pt_2_10_net30',code: '2_10_net30', name: '2/10 Net 30',         description: '2% if paid in 10 days, otherwise net 30', schedule: [{ days: 30, percent: 100 }], earlyDiscountPercent: 2, earlyDiscountDays: 10, sequence: 120 },
  ],
}
