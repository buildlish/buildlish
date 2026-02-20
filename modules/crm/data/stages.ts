export default {
  model: 'crm_stages',
  noupdate: false,
  records: [
    { xmlid: 'stage_new', name: 'New', code: 'new', sequence: 1, probability: 10, isWon: false, isFolded: false, is_active: true, color: '#6366f1' },
    { xmlid: 'stage_qualified', name: 'Qualified', code: 'qualified', sequence: 2, probability: 25, isWon: false, isFolded: false, is_active: true, color: '#3b82f6' },
    { xmlid: 'stage_proposition', name: 'Proposition', code: 'proposition', sequence: 3, probability: 50, isWon: false, isFolded: false, is_active: true, color: '#f59e0b' },
    { xmlid: 'stage_negotiation', name: 'Negotiation', code: 'negotiation', sequence: 4, probability: 75, isWon: false, isFolded: false, is_active: true, color: '#f97316' },
    { xmlid: 'stage_won', name: 'Won', code: 'won', sequence: 5, probability: 100, isWon: true, isFolded: false, is_active: true, color: '#22c55e' },
    { xmlid: 'stage_lost', name: 'Lost', code: 'lost', sequence: 6, probability: 0, isWon: false, isFolded: true, is_active: true, color: '#ef4444' },
  ],
}
