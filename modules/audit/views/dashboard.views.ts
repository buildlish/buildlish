export const dashboardViews = [
  {
    id: 'audit.dashboard',
    name: 'Audit & Compliance Dashboard',
    model: 'AuditTrail',
    type: 'dashboard',
    module: 'audit',
    is_default: false,
    definition: {
      id: 'audit.dashboard',
      name: 'Audit & Compliance Dashboard',
      type: 'dashboard',
      layout: {
        columns: 4,
        rows: [
          // Row 1: KPI cards
          {
            widgets: [
              {
                type: 'stat',
                title: 'Total Audit Events',
                model: 'AuditTrail',
                measure: 'count',
                icon: 'scroll-text',
                color: '#6366f1',
                colspan: 1,
              },
              {
                type: 'stat',
                title: 'Events Today',
                model: 'AuditTrail',
                measure: 'count',
                domain: [['timestamp', '>=', '__today__']],
                icon: 'calendar',
                color: '#3b82f6',
                colspan: 1,
              },
              {
                type: 'stat',
                title: 'Active Policies',
                model: 'AuditPolicy',
                measure: 'count',
                domain: [['isActive', '=', true]],
                icon: 'file-shield',
                color: '#22c55e',
                colspan: 1,
              },
              {
                type: 'stat',
                title: 'Failed Checks',
                model: 'ComplianceCheck',
                measure: 'count',
                domain: [['status', '=', 'failed']],
                icon: 'alert-triangle',
                color: '#ef4444',
                colspan: 1,
              },
            ],
          },
          // Row 2: Charts
          {
            widgets: [
              {
                type: 'chart',
                title: 'Audit Events by Action',
                model: 'AuditTrail',
                chartType: 'donut',
                groupBy: 'action',
                measure: 'count',
                colspan: 2,
              },
              {
                type: 'chart',
                title: 'Events Over Time',
                model: 'AuditTrail',
                chartType: 'line',
                groupBy: 'timestamp:day',
                measure: 'count',
                colspan: 2,
              },
            ],
          },
          // Row 3: Compliance status + recent activity
          {
            widgets: [
              {
                type: 'chart',
                title: 'Compliance Check Status',
                model: 'ComplianceCheck',
                chartType: 'bar',
                groupBy: 'status',
                measure: 'count',
                colors: {
                  passed: '#22c55e',
                  failed: '#ef4444',
                  warning: '#f97316',
                  pending: '#6366f1',
                  running: '#f59e0b',
                },
                colspan: 2,
              },
              {
                type: 'list',
                title: 'Recent Audit Events',
                model: 'AuditTrail',
                fields: ['timestamp', 'action', 'model', 'recordName', 'userName'],
                orderBy: ['-timestamp'],
                limit: 10,
                colspan: 2,
              },
            ],
          },
          // Row 4: Top models + users
          {
            widgets: [
              {
                type: 'chart',
                title: 'Most Audited Models',
                model: 'AuditTrail',
                chartType: 'bar',
                groupBy: 'model',
                measure: 'count',
                limit: 10,
                colspan: 2,
              },
              {
                type: 'chart',
                title: 'Most Active Users',
                model: 'AuditTrail',
                chartType: 'bar',
                groupBy: 'userName',
                measure: 'count',
                limit: 10,
                colspan: 2,
              },
            ],
          },
        ],
      },
    },
  },
]
