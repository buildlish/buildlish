import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Payroll',
    code: 'hrpay_main',
    icon: 'wallet',
    sequence: 10,
    children: [
      { name: 'Payroll runs',    code: 'hrpay_runs',     model: 'PayrollRun',    view_type: 'list',   icon: 'play',           sequence: 10 },
      { name: 'Payroll periods', code: 'hrpay_periods',  model: 'PayrollPeriod', view_type: 'list',   icon: 'calendar-range', sequence: 15 },
      { name: 'Payslips',        code: 'hrpay_payslips', model: 'Payslip',       view_type: 'list',   icon: 'receipt',        sequence: 20 },
    ],
  },
  {
    name: 'Adjustments',
    code: 'hrpay_adjust',
    icon: 'sliders',
    sequence: 20,
    children: [
      { name: 'Additional salary', code: 'hrpay_addl', model: 'AdditionalSalary', view_type: 'kanban', icon: 'plus-square', sequence: 10 },
      { name: 'Arrears',           code: 'hrpay_arr',  model: 'Arrear',           view_type: 'kanban', icon: 'rewind',      sequence: 20 },
    ],
  },
  {
    name: 'Gratuity & Tax',
    code: 'hrpay_compliance',
    icon: 'shield-check',
    sequence: 30,
    children: [
      { name: 'Gratuity',       code: 'hrpay_grat',   model: 'Gratuity',      view_type: 'kanban', icon: 'banknote',  sequence: 10 },
      { name: 'Gratuity rules', code: 'hrpay_grules', model: 'GratuityRule',  view_type: 'list',   icon: 'book-open', sequence: 20 },
      { name: 'Income tax slabs', code: 'hrpay_tax',  model: 'IncomeTaxSlab', view_type: 'list',   icon: 'bar-chart', sequence: 30 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hrpay_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'Salary components', code: 'hrpay_components', model: 'SalaryComponent', view_type: 'list', icon: 'tag',    sequence: 10 },
      { name: 'Salary structures', code: 'hrpay_structures', model: 'SalaryStructure', view_type: 'list', icon: 'layers', sequence: 20 },
      { name: 'Structure lines',   code: 'hrpay_strlines',   model: 'StructureLine',   view_type: 'list', icon: 'list',   sequence: 30 },
    ],
  },
]
