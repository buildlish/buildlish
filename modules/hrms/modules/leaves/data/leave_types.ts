/**
 * Seed leave types — sensible defaults for a typical org.
 */
export default {
  model: 'hr_leave_types',
  noupdate: false,
  records: [
    { xmlid: 'hrlv.type_annual',      code: 'ANNUAL',  name: 'Annual leave',     category: 'annual',      isPaid: true,  allocationMode: 'fixed',    defaultAnnualDays: 21, maxCarryoverDays: 5,  countWeekends: false, countPublicHolidays: false, allowHalfDay: true, requiresManagerApproval: true,  requiresHrApproval: false, color: '#10b981', icon: 'palm-tree',  sequence: 10, isActive: true },
    { xmlid: 'hrlv.type_sick',        code: 'SICK',    name: 'Sick leave',       category: 'sick',        isPaid: true,  allocationMode: 'fixed',    defaultAnnualDays: 14, countWeekends: false, countPublicHolidays: false, allowHalfDay: true, requiresAttachment: true,  requiresManagerApproval: false, requiresHrApproval: true, autoApprove: false, color: '#ef4444', icon: 'thermometer', sequence: 20, isActive: true },
    { xmlid: 'hrlv.type_casual',      code: 'CASUAL',  name: 'Casual leave',     category: 'casual',      isPaid: true,  allocationMode: 'fixed',    defaultAnnualDays: 7,  countWeekends: false, countPublicHolidays: false, allowHalfDay: true, requiresManagerApproval: true,  color: '#0ea5e9', icon: 'coffee',   sequence: 30, isActive: true },
    { xmlid: 'hrlv.type_maternity',   code: 'MAT',     name: 'Maternity leave',  category: 'maternity',   isPaid: true,  allocationMode: 'on_demand', defaultAnnualDays: 90, requiresAttachment: true, requiresManagerApproval: false, requiresHrApproval: true, color: '#ec4899', icon: 'baby',     sequence: 40, isActive: true, allowedGenders: ['female'] },
    { xmlid: 'hrlv.type_paternity',   code: 'PAT',     name: 'Paternity leave',  category: 'paternity',   isPaid: true,  allocationMode: 'on_demand', defaultAnnualDays: 10, requiresAttachment: true, requiresManagerApproval: false, requiresHrApproval: true, color: '#6366f1', icon: 'baby',     sequence: 50, isActive: true, allowedGenders: ['male'] },
    { xmlid: 'hrlv.type_bereavement', code: 'BEREAV',  name: 'Bereavement',      category: 'bereavement', isPaid: true,  allocationMode: 'on_demand', defaultAnnualDays: 5,  requiresManagerApproval: false, requiresHrApproval: true, color: '#64748b', icon: 'heart',    sequence: 60, isActive: true },
    { xmlid: 'hrlv.type_hajj',        code: 'HAJJ',    name: 'Hajj leave',       category: 'religious',   isPaid: true,  allocationMode: 'on_demand', defaultAnnualDays: 15, requiresManagerApproval: false, requiresHrApproval: true, color: '#f59e0b', icon: 'moon',     sequence: 70, isActive: true, minTenureMonths: 24 },
    { xmlid: 'hrlv.type_unpaid',      code: 'UNPAID',  name: 'Unpaid leave',     category: 'unpaid',      isPaid: false, allocationMode: 'on_demand', payrollCode: 'UNPAID_LEAVE', requiresManagerApproval: true,  requiresHrApproval: true, color: '#94a3b8', icon: 'minus',    sequence: 80, isActive: true },
    { xmlid: 'hrlv.type_comp',        code: 'COMP',    name: 'Compensatory off', category: 'compensatory',isPaid: true,  allocationMode: 'on_demand', allowHalfDay: true, requiresManagerApproval: true,  color: '#a855f7', icon: 'shuffle',  sequence: 90, isActive: true },
  ],
}
