/**
 * Demo organisational tree — gives Departments list / tree something to show.
 */
export default {
  model: 'hr_departments',
  noupdate: true,
  records: [
    { xmlid: 'hremp.dept_exec',    code: 'EXEC',  name: 'Executive',   sequence: 10, color: '#0f172a', icon: 'crown',         isActive: true, description: 'C-suite and board' },
    { xmlid: 'hremp.dept_eng',     code: 'ENG',   name: 'Engineering', sequence: 20, color: '#6366f1', icon: 'code',          isActive: true, description: 'Software engineering' },
    { xmlid: 'hremp.dept_product', code: 'PROD',  name: 'Product',     sequence: 30, color: '#a855f7', icon: 'lightbulb',     isActive: true, description: 'Product management & design' },
    { xmlid: 'hremp.dept_sales',   code: 'SALES', name: 'Sales',       sequence: 40, color: '#10b981', icon: 'shopping-cart', isActive: true, description: 'Revenue & sales' },
    { xmlid: 'hremp.dept_mkt',     code: 'MKT',   name: 'Marketing',   sequence: 50, color: '#ec4899', icon: 'megaphone',     isActive: true, description: 'Brand, growth & content' },
    { xmlid: 'hremp.dept_ops',     code: 'OPS',   name: 'Operations',  sequence: 60, color: '#0ea5e9', icon: 'boxes',         isActive: true, description: 'Supply chain & fulfilment' },
    { xmlid: 'hremp.dept_finance', code: 'FIN',   name: 'Finance',     sequence: 70, color: '#f59e0b', icon: 'wallet',        isActive: true, description: 'Accounting & FP&A' },
    { xmlid: 'hremp.dept_hr',      code: 'HR',    name: 'People',      sequence: 80, color: '#22d3ee', icon: 'users',         isActive: true, description: 'People operations & talent' },
    { xmlid: 'hremp.dept_legal',   code: 'LEGAL', name: 'Legal',       sequence: 90, color: '#64748b', icon: 'scale',         isActive: true, description: 'Legal & compliance' },
  ],
}
