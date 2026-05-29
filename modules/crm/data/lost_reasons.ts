/**
 * Default lost reasons — the categories that explain the most lost
 * deals across industries. Reporting groups by these.
 */
export default {
  model: 'crm_lost_reasons',
  noupdate: false,
  records: [
    { xmlid: 'crm.lost_price',         name: 'Too expensive',        code: 'PRICE',       sequence: 10, color: '#ef4444' },
    { xmlid: 'crm.lost_competitor',    name: 'Lost to competitor',   code: 'COMPETITOR',  sequence: 20, color: '#f59e0b' },
    { xmlid: 'crm.lost_timing',        name: 'Bad timing',           code: 'TIMING',      sequence: 30, color: '#8b5cf6' },
    { xmlid: 'crm.lost_no_response',   name: 'No response',          code: 'NO_RESPONSE', sequence: 40, color: '#94a3b8' },
    { xmlid: 'crm.lost_not_a_fit',     name: 'Not the right fit',    code: 'NOT_FIT',     sequence: 50, color: '#64748b' },
    { xmlid: 'crm.lost_budget',        name: 'No budget',            code: 'BUDGET',      sequence: 60, color: '#ec4899' },
    { xmlid: 'crm.lost_internal',      name: 'Internal solution',    code: 'INTERNAL',    sequence: 70, color: '#06b6d4' },
    { xmlid: 'crm.lost_duplicate',     name: 'Duplicate',            code: 'DUPLICATE',   sequence: 80, color: '#a3a3a3' },
    { xmlid: 'crm.lost_other',         name: 'Other',                code: 'OTHER',       sequence: 99, color: '#737373' },
  ],
}
