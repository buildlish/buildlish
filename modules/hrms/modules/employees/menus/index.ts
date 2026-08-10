import type { MenuDefinition } from '@buildlish/core'

export const menus: MenuDefinition[] = [
  {
    name: 'Employees',
    code: 'hremp_main',
    icon: 'users',
    sequence: 10,
    children: [
      { name: 'Directory',         code: 'hremp_directory', model: 'Employee',           view_type: 'kanban', icon: 'address-book', sequence: 10 },
      { name: 'All employees',     code: 'hremp_list',      model: 'Employee',           view_type: 'list',   icon: 'list',         sequence: 20 },
      { name: 'Dependents',        code: 'hremp_deps',      model: 'EmployeeDependent',  view_type: 'list',   icon: 'users-round',  sequence: 30 },
      { name: 'Emergency contacts',code: 'hremp_ec',        model: 'EmergencyContact',   view_type: 'list',   icon: 'phone',        sequence: 40 },
    ],
  },
  {
    name: 'Organisation',
    code: 'hremp_org',
    icon: 'sitemap',
    sequence: 20,
    children: [
      { name: 'Branches',      code: 'hremp_branches',  model: 'Branch',      view_type: 'kanban', icon: 'globe',     sequence: 5 },
      { name: 'Departments',   code: 'hremp_depts',     model: 'Department',  view_type: 'list',   icon: 'building',  sequence: 10 },
      { name: 'Job positions', code: 'hremp_positions', model: 'JobPosition', view_type: 'list',   icon: 'briefcase', sequence: 20 },
    ],
  },
  {
    name: 'Compliance',
    code: 'hremp_compliance',
    icon: 'shield-check',
    sequence: 25,
    children: [
      { name: 'Branch registrations', code: 'hremp_branch_regs', model: 'BranchRegistration', view_type: 'kanban', icon: 'clipboard-check', sequence: 10 },
      { name: 'Expiring soon',        code: 'hremp_branch_regs_exp', model: 'BranchRegistration', view_type: 'list', icon: 'alarm-clock', sequence: 20 },
    ],
  },
  {
    name: 'Contracts',
    code: 'hremp_contracts_main',
    icon: 'file-text',
    sequence: 30,
    children: [
      { name: 'Contracts', code: 'hremp_contracts', model: 'EmploymentContract', view_type: 'list', icon: 'file-text', sequence: 10 },
      { name: 'Skills',    code: 'hremp_skills',    model: 'EmployeeSkill',      view_type: 'list', icon: 'star',      sequence: 20 },
    ],
  },
  {
    name: 'Banking & IDs',
    code: 'hremp_banking',
    icon: 'landmark',
    sequence: 40,
    children: [
      { name: 'Bank accounts',  code: 'hremp_banks',  model: 'EmployeeBankAccount', view_type: 'list', icon: 'landmark',    sequence: 10 },
      { name: 'Government IDs', code: 'hremp_govids', model: 'GovernmentId',        view_type: 'list', icon: 'badge-check', sequence: 20 },
    ],
  },
  {
    name: 'Configuration',
    code: 'hremp_config',
    icon: 'settings',
    sequence: 90,
    children: [
      { name: 'HR settings',            code: 'hremp_settings',     model: 'HrSettings',              view_type: 'list', icon: 'settings',       sequence: 10 },
      { name: 'Registration kinds',     code: 'hremp_reg_kinds',    model: 'BranchRegistrationKind',  view_type: 'list', icon: 'library',        sequence: 20 },
    ],
  },
]
