export const complianceCheckViews = [
  {
    id: 'compliance_check.list',
    name: 'Compliance Checks',
    model: 'ComplianceCheck',
    type: 'list',
    module: 'audit',
    is_default: true,
    definition: {
      id: 'compliance_check.list',
      name: 'Compliance Checks',
      type: 'list',
      model: 'ComplianceCheck',
      search: true,
      create: true,
      edit: true,
      delete: true,
      orderBy: ['-lastRunAt'],
      fields: {
        name: { type: 'string', string: 'Check Name' },
        checkType: {
          type: 'selection', string: 'Type', widget: 'badge', selection: [
            ['data_integrity', 'Data Integrity'],
            ['access_review', 'Access Review'],
            ['retention', 'Retention'],
            ['policy_violation', 'Policy Violation'],
            ['custom', 'Custom'],
          ],
        },
        status: {
          type: 'selection', string: 'Status', widget: 'badge', selection: [
            ['pending', 'Pending'],
            ['running', 'Running'],
            ['passed', 'Passed'],
            ['failed', 'Failed'],
            ['warning', 'Warning'],
          ],
        },
        severity: {
          type: 'selection', string: 'Severity', widget: 'badge', selection: [
            ['info', 'Info'],
            ['warning', 'Warning'],
            ['critical', 'Critical'],
          ],
        },
        lastRunAt: { type: 'datetime', string: 'Last Run' },
        recordsChecked: { type: 'integer', string: 'Records' },
        issuesFound: { type: 'integer', string: 'Issues' },
        isActive: { type: 'boolean', string: 'Active' },
      },
      filters: [
        { id: 'active', name: 'Active', domain: [['isActive', '=', true]] },
        { id: 'failed', name: 'Failed', domain: [['status', '=', 'failed']] },
        { id: 'warning', name: 'Warnings', domain: [['status', '=', 'warning']] },
        { id: 'critical', name: 'Critical', domain: [['severity', '=', 'critical']] },
      ],
    },
  },
  {
    id: 'compliance_check.form',
    name: 'Compliance Check',
    model: 'ComplianceCheck',
    type: 'form',
    module: 'audit',
    is_default: true,
    definition: {
      id: 'compliance_check.form',
      name: 'Compliance Check',
      type: 'form',
      model: 'ComplianceCheck',
      edit: true,
      fields: {
        name: { type: 'string', string: 'Check Name', required: true },
        description: { type: 'text', string: 'Description' },
        checkType: {
          type: 'selection', string: 'Check Type', required: true, selection: [
            ['data_integrity', 'Data Integrity'],
            ['access_review', 'Access Review'],
            ['retention', 'Retention'],
            ['policy_violation', 'Policy Violation'],
            ['custom', 'Custom'],
          ],
        },
        status: {
          type: 'selection', string: 'Status', selection: [
            ['pending', 'Pending'],
            ['running', 'Running'],
            ['passed', 'Passed'],
            ['failed', 'Failed'],
            ['warning', 'Warning'],
          ],
        },
        severity: {
          type: 'selection', string: 'Severity', selection: [
            ['info', 'Info'],
            ['warning', 'Warning'],
            ['critical', 'Critical'],
          ],
        },
        rule: { type: 'json', string: 'Rule Definition', required: true },
        schedule: { type: 'string', string: 'Schedule (cron)', help: 'e.g., 0 0 * * * for daily at midnight' },
        policyId: { type: 'many2one', string: 'Linked Policy', relation: 'audit_policies' },
        lastRunAt: { type: 'datetime', string: 'Last Run', readonly: true },
        lastResult: { type: 'json', string: 'Last Result', readonly: true },
        recordsChecked: { type: 'integer', string: 'Records Checked', readonly: true },
        issuesFound: { type: 'integer', string: 'Issues Found', readonly: true },
        isActive: { type: 'boolean', string: 'Active' },
      },
      layout: {
        header: [
          { columns: 2, fields: ['name', 'checkType', 'severity', 'status', 'isActive', 'schedule'] },
        ],
        tabs: [
          {
            name: 'Rule',
            groups: [
              { columns: 1, fields: ['rule', 'description'] },
            ],
          },
          {
            name: 'Results',
            groups: [
              { columns: 2, fields: ['lastRunAt', 'recordsChecked', 'issuesFound'] },
              { string: 'Result Details', columns: 1, fields: ['lastResult'] },
            ],
          },
          {
            name: 'Settings',
            groups: [
              { columns: 2, fields: ['policyId'] },
            ],
          },
        ],
      },
    },
  },
]
