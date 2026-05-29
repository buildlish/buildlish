/**
 * Demo sales teams — gives the SalesTeam list / kanban something to show.
 */
export default {
  model: 'ops_sales_teams',
  noupdate: true,
  records: [
    { xmlid: 'opssales.team_emea',    code: 'EMEA',    name: 'EMEA',           quotaAmount: 5000000, currencyCode: 'USD', color: '#0ea5e9', isActive: true, description: 'Europe, Middle East & Africa' },
    { xmlid: 'opssales.team_apac',    code: 'APAC',    name: 'APAC',           quotaAmount: 3500000, currencyCode: 'USD', color: '#a855f7', isActive: true, description: 'Asia Pacific' },
    { xmlid: 'opssales.team_amer',    code: 'AMER',    name: 'Americas',       quotaAmount: 8000000, currencyCode: 'USD', color: '#10b981', isActive: true, description: 'North + South America' },
    { xmlid: 'opssales.team_gcc',     code: 'GCC',     name: 'GCC',            quotaAmount: 2000000, currencyCode: 'USD', color: '#f59e0b', isActive: true, description: 'Saudi Arabia, UAE, Kuwait, Qatar, Bahrain, Oman' },
    { xmlid: 'opssales.team_partner', code: 'PARTNER', name: 'Channel Sales',  quotaAmount: 1500000, currencyCode: 'USD', color: '#ec4899', isActive: true, description: 'Partner & reseller-driven deals' },
  ],
}
