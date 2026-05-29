/**
 * Seed salary components for KSA-style payroll.
 * Customers should extend / clone for their jurisdiction.
 */
export default {
  model: 'hr_salary_components',
  noupdate: false,
  records: [
    // ── Earnings ──
    { xmlid: 'hrpay.comp_basic',     code: 'BASIC',     name: 'Basic salary',       componentType: 'earning',      computeMethod: 'fixed',            amount: 0,    sequence: 10, appearsOnPayslip: true, includeInGross: true, includeInNet: true, includeInTaxable: true, color: '#10b981' },
    { xmlid: 'hrpay.comp_hra',       code: 'HRA',       name: 'Housing allowance',  componentType: 'earning',      computeMethod: 'percent_of_basic', rate: 0.25,   sequence: 20, appearsOnPayslip: true, includeInGross: true, includeInNet: true, includeInTaxable: false, color: '#0ea5e9' },
    { xmlid: 'hrpay.comp_trans',     code: 'TRANSPORT', name: 'Transport allowance',componentType: 'earning',      computeMethod: 'fixed',            amount: 500,  sequence: 30, appearsOnPayslip: true, includeInGross: true, includeInNet: true, includeInTaxable: false, color: '#0ea5e9' },
    { xmlid: 'hrpay.comp_ot',        code: 'OT',        name: 'Overtime',           componentType: 'earning',      computeMethod: 'per_hour',         amount: 0,    sequence: 40, appearsOnPayslip: true, includeInGross: true, includeInNet: true, includeInTaxable: true,  color: '#6366f1' },
    { xmlid: 'hrpay.comp_bonus',     code: 'BONUS',     name: 'Bonus',              componentType: 'earning',      computeMethod: 'fixed',            amount: 0,    sequence: 50, appearsOnPayslip: true, includeInGross: true, includeInNet: true, includeInTaxable: true,  color: '#a855f7' },
    { xmlid: 'hrpay.comp_comm',      code: 'COMMISSION',name: 'Commission',         componentType: 'earning',      computeMethod: 'formula',          formula: 'sales.totalAmount * 0.05', sequence: 60, appearsOnPayslip: true, includeInGross: true, includeInNet: true, includeInTaxable: true, color: '#a855f7' },

    // ── Deductions ──
    { xmlid: 'hrpay.comp_unpaid',    code: 'UNPAID_LEAVE', name: 'Unpaid leave deduction', componentType: 'deduction', computeMethod: 'per_day',        amount: 0,   sequence: 110, appearsOnPayslip: true, includeInGross: false, includeInNet: true, includeInTaxable: false, color: '#94a3b8' },
    { xmlid: 'hrpay.comp_loan',      code: 'LOAN_DED',     name: 'Loan repayment',         componentType: 'loan',      computeMethod: 'fixed',          amount: 0,   sequence: 120, appearsOnPayslip: true, includeInGross: false, includeInNet: true, includeInTaxable: false, color: '#f59e0b' },

    // ── Statutory (KSA — GOSI) ──
    { xmlid: 'hrpay.comp_gosi_emp',  code: 'GOSI_EMP',  name: 'GOSI (employee)',    componentType: 'contribution', computeMethod: 'percent_of_basic', rate: 0.09,  sequence: 210, appearsOnPayslip: true,  includeInGross: false, includeInNet: true,  includeInTaxable: false, color: '#ef4444' },
    { xmlid: 'hrpay.comp_gosi_comp', code: 'GOSI_COMP', name: 'GOSI (employer)',    componentType: 'contribution', computeMethod: 'percent_of_basic', rate: 0.12,  sequence: 220, appearsOnPayslip: false, includeInGross: false, includeInNet: false, includeInTaxable: false, color: '#ef4444' },

    // ── Reimbursement ──
    { xmlid: 'hrpay.comp_reimb',     code: 'REIMB',     name: 'Expense reimbursement', componentType: 'reimbursement', computeMethod: 'fixed', amount: 0, sequence: 310, appearsOnPayslip: true, includeInGross: false, includeInNet: true, includeInTaxable: false, color: '#22d3ee' },
  ],
}
