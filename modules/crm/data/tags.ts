/**
 * Starter tag set — universally useful labels for any pipeline.
 */
export default {
  model: 'crm_tags',
  noupdate: false,
  records: [
    { xmlid: 'crm.tag_hot',          name: 'Hot',          color: '#ef4444' },
    { xmlid: 'crm.tag_warm',         name: 'Warm',         color: '#f59e0b' },
    { xmlid: 'crm.tag_cold',         name: 'Cold',         color: '#3b82f6' },
    { xmlid: 'crm.tag_vip',          name: 'VIP',          color: '#a855f7' },
    { xmlid: 'crm.tag_icp',          name: 'ICP-fit',      color: '#10b981' },
    { xmlid: 'crm.tag_followup_q4',  name: 'Follow-up Q4', color: '#ec4899' },
    { xmlid: 'crm.tag_strategic',    name: 'Strategic',    color: '#6366f1' },
    { xmlid: 'crm.tag_at_risk',      name: 'At risk',      color: '#dc2626' },
  ],
}
