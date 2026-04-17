export const menus = [
  {
    name: 'Dashboard',
    code: 'audit_dashboard_menu',
    model: 'AuditTrail',
    view_id: 'audit.dashboard',
    view_type: 'dashboard',
    icon: 'layout-dashboard',
    sequence: 1,
  },
  {
    name: 'Audit Trail',
    code: 'audit_group',
    icon: 'history',
    sequence: 10,
    children: [
      {
        name: 'Trail',
        code: 'audit_trail_menu',
        model: 'AuditTrail',
        view_type: 'list',
        icon: 'scroll-text',
        sequence: 10,
      },
    ],
  },
  {
    name: 'Compliance',
    code: 'audit_compliance_group',
    icon: 'shield-check',
    sequence: 20,
    children: [
      {
        name: 'Policies',
        code: 'audit_policies_menu',
        model: 'AuditPolicy',
        view_type: 'list',
        icon: 'file-shield',
        sequence: 10,
      },
      {
        name: 'Checks',
        code: 'audit_compliance_checks_menu',
        model: 'ComplianceCheck',
        view_type: 'list',
        icon: 'check-circle-2',
        sequence: 20,
      },
    ],
  },
]
